// Persisted backups of the Windows sound scheme.
//
// A backup is the set of `.Current` values (raw bytes + registry type) of
// every event on this PC, captured before anything is written. Stored as one
// JSON file per backup under the app's own data dir, so a backup survives app
// restarts and app upgrades — the data dir is keyed by the bundle identifier,
// not by the install path, so reinstalling or upgrading to a new version keeps
// them.

use std::collections::HashSet;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};

use serde::{Deserialize, Serialize};

use crate::windows_sound::EventSnapshot;

/// What was about to happen when the backup was taken.
#[derive(Debug, Serialize, Deserialize, Clone, Copy, PartialEq, Eq, Default)]
#[serde(rename_all = "kebab-case")]
pub enum BackupKind {
    #[default]
    BeforeApply,
    BeforeRestore,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct BackupRecord {
    pub id: String,
    pub created_at: String,
    pub label: String,
    pub pack_name: Option<String>,
    /// Absent in files written by 0.5.0 and earlier, which only backed up
    /// before an apply.
    #[serde(default)]
    pub kind: BackupKind,
    pub snapshots: Vec<EventSnapshot>,
}

/// What the backup list needs.
#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct BackupSummary {
    pub id: String,
    pub created_at: String,
    pub label: String,
    pub pack_name: Option<String>,
    pub kind: BackupKind,
    /// The most recent backup that holds none of Chimer's files: the sounds
    /// this person had chosen, or that Windows came with. At most one is set.
    pub own_sounds: bool,
    pub event_count: usize,
    pub size_bytes: u64,
}

/// Takes the directory rather than an AppHandle so the whole backup cycle is
/// exercisable in tests without a running Tauri app.
fn ensure_dir(dir: &Path) -> Result<(), String> {
    std::fs::create_dir_all(dir).map_err(|e| e.to_string())
}

fn record_path(dir: &Path, id: &str) -> Result<PathBuf, String> {
    // Ids are generated internally, but this is the boundary where one is
    // turned back into a filesystem path — reject anything that isn't the
    // shape we generate rather than trusting the caller.
    let safe = !id.is_empty()
        && id.len() <= 64
        && id
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_');
    if !safe {
        return Err("Invalid backup id.".to_string());
    }
    let mut path = PathBuf::from(dir);
    path.push(format!("{id}.json"));
    Ok(path)
}

/// Backup ids are generated here rather than accepted from the frontend so a
/// caller can't overwrite an existing backup by passing a colliding id. Two
/// backups in the same millisecond get consecutive ids for the same reason.
fn free_id(dir: &Path) -> Result<(String, PathBuf), String> {
    let mut millis = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0);
    loop {
        let id = format!("bkp-{millis}");
        let path = record_path(dir, &id)?;
        if !path.exists() {
            return Ok((id, path));
        }
        millis += 1;
    }
}

pub fn save(
    dir: &Path,
    created_at: String,
    label: String,
    pack_name: Option<String>,
    kind: BackupKind,
    snapshots: Vec<EventSnapshot>,
) -> Result<BackupRecord, String> {
    ensure_dir(dir)?;
    let (id, path) = free_id(dir)?;
    let record = BackupRecord {
        id,
        created_at,
        label,
        pack_name,
        kind,
        snapshots,
    };
    let json = serde_json::to_vec(&record).map_err(|e| e.to_string())?;

    // Flushed to disk and only then given its real name. The registry write
    // comes right after this, so a backup that exists only in a disk cache
    // would be worthless in the one case that needs it: a PC that turned off
    // halfway through.
    let partial = path.with_extension("part");
    let written = std::fs::File::create(&partial)
        .and_then(|mut file| file.write_all(&json).and_then(|()| file.sync_all()))
        .and_then(|()| std::fs::rename(&partial, &path));
    if let Err(err) = written {
        let _ = std::fs::remove_file(&partial);
        return Err(err.to_string());
    }
    Ok(record)
}

/// Every readable backup, oldest first. A single corrupt file shouldn't make
/// the others unreachable, so it is skipped.
fn read_all(dir: &Path) -> Vec<(BackupRecord, u64)> {
    let Ok(entries) = std::fs::read_dir(dir) else {
        return Vec::new();
    };
    let mut records: Vec<(BackupRecord, u64)> = entries
        .flatten()
        .filter(|entry| entry.path().extension().and_then(|e| e.to_str()) == Some("json"))
        .filter_map(|entry| {
            let bytes = std::fs::read(entry.path()).ok()?;
            let record = serde_json::from_slice::<BackupRecord>(&bytes).ok()?;
            Some((record, bytes.len() as u64))
        })
        .collect();
    // Ids embed the moment the backup was taken. They are all 17 characters
    // until the year 2286, so comparing them as text is comparing time.
    records.sort_by(|a, b| a.0.id.cmp(&b.0.id));
    records
}

/// The scheme as it was when `records[index]` was taken, including events that
/// backup never recorded.
///
/// Versions up to 0.5.0 only saved the events they were about to change, and
/// each version changed a few more. Restoring an old backup therefore left the
/// newer events playing the last pack. The missing ones are taken from the
/// first later backup that has them: nothing had touched the event until then,
/// so that is also what it was at the time.
fn complete_snapshots(records: &[(BackupRecord, u64)], index: usize) -> Vec<EventSnapshot> {
    let mut seen = HashSet::new();
    let mut complete = Vec::new();
    for (record, _) in &records[index..] {
        for snapshot in &record.snapshots {
            if seen.insert(snapshot.key()) {
                complete.push(snapshot.clone());
            }
        }
    }
    complete
}

fn own_sounds_index(records: &[(BackupRecord, u64)], chimer_files: &Path) -> Option<usize> {
    records.iter().rposition(|(record, _)| {
        !record.snapshots.is_empty() && !record.snapshots.iter().any(|s| s.uses(chimer_files))
    })
}

pub fn list(dir: &Path, chimer_files: &Path) -> Result<Vec<BackupSummary>, String> {
    ensure_dir(dir)?;
    let records = read_all(dir);
    let own = own_sounds_index(&records, chimer_files);
    let mut summaries: Vec<BackupSummary> = records
        .into_iter()
        .enumerate()
        .map(|(index, (record, size_bytes))| BackupSummary {
            id: record.id,
            created_at: record.created_at,
            label: record.label,
            pack_name: record.pack_name,
            kind: record.kind,
            own_sounds: Some(index) == own,
            event_count: record.snapshots.len(),
            size_bytes,
        })
        .collect();
    summaries.reverse();
    Ok(summaries)
}

/// The full scheme a backup stands for.
pub fn read(dir: &Path, id: &str) -> Result<Vec<EventSnapshot>, String> {
    record_path(dir, id)?;
    let records = read_all(dir);
    let index = records
        .iter()
        .position(|(record, _)| record.id == id)
        .ok_or_else(|| "Backup not found.".to_string())?;
    Ok(complete_snapshots(&records, index))
}

/// The sounds this person had before Chimer's, if any backup still has them.
pub fn own_sounds(dir: &Path, chimer_files: &Path) -> Option<Vec<EventSnapshot>> {
    let records = read_all(dir);
    own_sounds_index(&records, chimer_files).map(|index| complete_snapshots(&records, index))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_dir(tag: &str) -> PathBuf {
        // Accents and spaces on purpose: this is what a folder under
        // C:\Users\Zé Ação looks like.
        let dir = std::env::temp_dir().join(format!("chimer cópias é ção {tag}"));
        let _ = std::fs::remove_dir_all(&dir);
        dir
    }

    fn sound(event: &str, path: &str) -> EventSnapshot {
        EventSnapshot {
            app: ".Default".into(),
            event: event.into(),
            previous_sound: Some(path.into()),
            previous_raw: None,
        }
    }

    fn take(dir: &Path, name: &str, snapshots: Vec<EventSnapshot>) -> String {
        save(
            dir,
            "2026-12-25T10:00:00.000Z".into(),
            format!("Before applying {name}"),
            Some(name.into()),
            BackupKind::BeforeApply,
            snapshots,
        )
        .expect("save")
        .id
    }

    const MINE: &str = r"C:\Music\olá.wav";
    const PACK: &str = r"C:\Users\Zé\AppData\Roaming\com.sounddeck.app\packs\xp\a.wav";
    const FILES: &str = r"C:\Users\Zé\AppData\Roaming\com.sounddeck.app\packs";

    #[test]
    fn backups_taken_in_the_same_moment_do_not_overwrite_each_other() {
        let dir = temp_dir("burst");
        let ids: HashSet<String> = (0..20)
            .map(|_| take(&dir, "XP", vec![sound("SystemHand", MINE)]))
            .collect();
        assert_eq!(ids.len(), 20);
        assert_eq!(list(&dir, Path::new(FILES)).expect("list").len(), 20);
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn own_sounds_is_the_latest_backup_without_a_chimer_file() {
        let dir = temp_dir("own");
        take(&dir, "XP", vec![sound("SystemHand", r"C:\Windows\Media\a.wav")]);
        take(&dir, "98", vec![sound("SystemHand", PACK)]);
        // They restored, chose a sound of their own, and applied again.
        let own = take(&dir, "Vista", vec![sound("SystemHand", MINE)]);
        take(&dir, "7", vec![sound("SystemHand", PACK)]);

        let listed = list(&dir, Path::new(FILES)).expect("list");
        let flagged: Vec<_> = listed.iter().filter(|b| b.own_sounds).collect();
        assert_eq!(flagged.len(), 1);
        assert_eq!(flagged[0].id, own);
        assert_eq!(listed[0].pack_name.as_deref(), Some("7"), "newest first");
        assert_eq!(
            own_sounds(&dir, Path::new(FILES)).expect("own")[0]
                .previous_sound
                .as_deref(),
            Some(MINE)
        );
        let _ = std::fs::remove_dir_all(&dir);
    }

    /// 0.4.0 backed up 25 events and 0.5.0 backs up 28. Restoring the 0.4.0
    /// one has to bring the other three back as well.
    #[test]
    fn events_an_old_backup_never_recorded_come_from_the_next_one() {
        let dir = temp_dir("partial");
        let first = take(&dir, "XP", vec![sound("SystemHand", MINE)]);
        take(
            &dir,
            "98",
            vec![sound("SystemHand", PACK), sound("Navigating", MINE)],
        );
        take(
            &dir,
            "Vista",
            vec![sound("SystemHand", PACK), sound("Navigating", PACK)],
        );

        let snapshots = read(&dir, &first).expect("read");
        assert_eq!(snapshots.len(), 2);
        assert!(snapshots
            .iter()
            .all(|s| s.previous_sound.as_deref() == Some(MINE)));
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn reads_the_files_older_versions_wrote_and_skips_a_corrupt_one() {
        let dir = temp_dir("legacy");
        std::fs::create_dir_all(&dir).expect("dir");
        std::fs::write(
            dir.join("bkp-1798175154072.json"),
            r#"{"id":"bkp-1798175154072","created_at":"2026-08-19T10:00:00.000Z",
                "label":"Before applying Windows XP","pack_name":"Windows XP",
                "snapshots":[{"app":".Default","event":"SystemHand",
                "previous_sound":null,"previous_raw":{"reg_type":2,"bytes":[]}}]}"#,
        )
        .expect("write");
        std::fs::write(dir.join("bkp-1798175154073.json"), "{ half a fi").expect("write");

        let listed = list(&dir, Path::new(FILES)).expect("list");
        assert_eq!(listed.len(), 1);
        assert_eq!(listed[0].kind, BackupKind::BeforeApply);
        assert!(listed[0].own_sounds);
        let _ = std::fs::remove_dir_all(&dir);
    }
}
