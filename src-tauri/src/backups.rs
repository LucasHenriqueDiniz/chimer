// Persisted backups of the Windows sound scheme.
//
// A backup is the set of `.Current` values (raw bytes + registry type) of
// every event on this PC, captured before anything is written. Stored as one
// JSON file per backup under the app's own data dir, so a backup survives app
// restarts and app upgrades — the data dir is keyed by the bundle identifier,
// not by the install path, so reinstalling or upgrading to a new version keeps
// them.

use std::collections::{HashMap, HashSet};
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
    /// The values Chimer was about to write right after taking this backup.
    /// Absent in files written by 0.5.0 and earlier.
    #[serde(default)]
    pub wrote: Option<Vec<EventSnapshot>>,
    /// The backup those values came from, when what followed was a restore.
    #[serde(default)]
    pub restores: Option<String>,
    pub snapshots: Vec<EventSnapshot>,
}

/// What Chimer does right after a backup is taken. Kept with the backup because
/// it is the only way to tell, later, a silence the person chose from one that
/// came with a pack.
pub enum Change {
    Apply(Vec<EventSnapshot>),
    Restore {
        id: String,
        values: Vec<EventSnapshot>,
    },
}

/// What the backup list needs.
#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct BackupSummary {
    pub id: String,
    pub created_at: String,
    pub label: String,
    pub pack_name: Option<String>,
    pub kind: BackupKind,
    /// The most recent backup in which nothing had been put there by Chimer:
    /// the sounds this person had chosen, or that Windows came with. At most
    /// one is set.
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
    snapshots: Vec<EventSnapshot>,
    change: Change,
) -> Result<BackupRecord, String> {
    ensure_dir(dir)?;
    let (id, path) = free_id(dir)?;
    let (kind, wrote, restores) = match change {
        Change::Apply(values) => (BackupKind::BeforeApply, values, None),
        Change::Restore { id, values } => (BackupKind::BeforeRestore, values, Some(id)),
    };
    let record = BackupRecord {
        id,
        created_at,
        label,
        pack_name,
        kind,
        wrote: Some(wrote),
        restores,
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
fn complete_snapshots(records: &Records, index: usize) -> Vec<EventSnapshot> {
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

type Records = [(BackupRecord, u64)];

/// The last backup that recorded each event, going forward through the list.
type LastSeen<'a> = HashMap<String, (usize, &'a EventSnapshot)>;

/// Whether `now` is something Chimer put there rather than the person.
///
/// Looking for Chimer's files is not enough: a pack also silences events and
/// sets some to the Windows sound, and custom packs up to 0.5.0 pointed at files
/// anywhere on the disk. So this follows the event from the last backup that
/// recorded it, through what Chimer wrote next, to `now`.
fn put_by_chimer(
    now: &EventSnapshot,
    seen: &LastSeen,
    records: &Records,
    chimers: &[HashSet<String>],
    chimer_files: &Path,
) -> bool {
    if now.uses(chimer_files) {
        return true;
    }
    let key = now.key();
    // The first time an event is recorded nothing had written to it yet.
    let Some(&(index, before)) = seen.get(&key) else {
        return false;
    };
    let record = &records[index].0;
    let unchanged = before.same_sound(now);
    let already = unchanged && chimers[index].contains(&key);

    let Some(wrote) = &record.wrote else {
        // Up to 0.5.0 a backup held just the events about to be written, and
        // not with what. A change since then may have been the person's, but
        // taking theirs for a pack's only means going back to an older backup,
        // and the opposite would call a pack their own sounds.
        return already || !unchanged;
    };
    let Some(value) = wrote.iter().find(|s| s.key() == key) else {
        return already;
    };
    if !value.same_sound(now) {
        return already;
    }
    match &record.restores {
        None => already || !unchanged,
        // A restored value belongs to whoever it belonged to back then.
        Some(id) => records[..index]
            .iter()
            .enumerate()
            .skip_while(|(_, (record, _))| record.id != *id)
            .find(|(_, (record, _))| record.snapshots.iter().any(|s| s.key() == key))
            .is_some_and(|(source, _)| chimers[source].contains(&key)),
    }
}

/// For each backup, the events that Chimer had written by the time it was
/// taken; and, for each event, the last backup that has it.
fn trace<'a>(records: &'a Records, chimer_files: &Path) -> (Vec<HashSet<String>>, LastSeen<'a>) {
    let mut chimers: Vec<HashSet<String>> = Vec::with_capacity(records.len());
    let mut seen = LastSeen::new();
    for (index, (record, _)) in records.iter().enumerate() {
        let set = record
            .snapshots
            .iter()
            .filter(|s| put_by_chimer(s, &seen, records, &chimers, chimer_files))
            .map(EventSnapshot::key)
            .collect();
        chimers.push(set);
        for snapshot in &record.snapshots {
            seen.insert(snapshot.key(), (index, snapshot));
        }
    }
    (chimers, seen)
}

fn own_sounds_index(records: &Records, chimer_files: &Path) -> Option<usize> {
    let (chimers, _) = trace(records, chimer_files);
    (0..records.len())
        .rev()
        .find(|&i| !records[i].0.snapshots.is_empty() && chimers[i].is_empty())
}

/// The events of the scheme in `now` that Chimer wrote and nobody changed since.
pub fn put_there_by_chimer(
    dir: &Path,
    chimer_files: &Path,
    now: &[EventSnapshot],
) -> HashSet<String> {
    let records = read_all(dir);
    let (chimers, seen) = trace(&records, chimer_files);
    let in_use = now.iter().any(|s| s.uses(chimer_files));
    now.iter()
        .filter(|s| put_by_chimer(s, &seen, &records, &chimers, chimer_files))
        // A change after a 0.5.0 backup is a guess. With no Chimer file left in
        // the scheme, it was the person switching to something else.
        .filter(|s| {
            in_use
                || seen
                    .get(&s.key())
                    .is_some_and(|(index, _)| records[*index].0.wrote.is_some())
        })
        .map(EventSnapshot::key)
        .collect()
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
        EventSnapshot::once_playing(".Default", event, path)
    }

    fn save_with(dir: &Path, name: &str, snapshots: Vec<EventSnapshot>, change: Change) -> String {
        save(
            dir,
            "2026-12-25T10:00:00.000Z".into(),
            format!("Before applying {name}"),
            Some(name.into()),
            snapshots,
            change,
        )
        .expect("save")
        .id
    }

    /// `before` is the scheme on the PC, `writes` what the pack puts there.
    fn take(
        dir: &Path,
        name: &str,
        before: Vec<EventSnapshot>,
        writes: Vec<EventSnapshot>,
    ) -> String {
        save_with(dir, name, before, Change::Apply(writes))
    }

    /// The same backup as 0.5.0 wrote it: only the events about to change, and
    /// nothing about what they were changed to.
    fn take_like_0_5_0(dir: &Path, name: &str, before: Vec<EventSnapshot>) -> String {
        let id = take(dir, name, before, Vec::new());
        let path = dir.join(format!("{id}.json"));
        let mut json: serde_json::Value =
            serde_json::from_slice(&std::fs::read(&path).expect("read")).expect("json");
        for field in ["wrote", "restores", "kind"] {
            json.as_object_mut().expect("object").remove(field);
        }
        std::fs::write(&path, json.to_string()).expect("write");
        id
    }

    fn own_id(dir: &Path) -> Option<String> {
        list(dir, Path::new(FILES))
            .expect("list")
            .into_iter()
            .find(|b| b.own_sounds)
            .map(|b| b.id)
    }

    const MINE: &str = r"C:\Music\olá.wav";
    const PACK: &str = r"C:\Users\Zé\AppData\Roaming\com.sounddeck.app\packs\xp\a.wav";
    const FILES: &str = r"C:\Users\Zé\AppData\Roaming\com.sounddeck.app\packs";

    #[test]
    fn backups_taken_in_the_same_moment_do_not_overwrite_each_other() {
        let dir = temp_dir("burst");
        let ids: HashSet<String> = (0..20)
            .map(|_| take(&dir, "XP", vec![sound("SystemHand", MINE)], Vec::new()))
            .collect();
        assert_eq!(ids.len(), 20);
        assert_eq!(list(&dir, Path::new(FILES)).expect("list").len(), 20);
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn own_sounds_is_the_latest_backup_that_chimer_had_no_part_in() {
        let dir = temp_dir("own");
        let hand = |path: &str| vec![sound("SystemHand", path)];
        let first = take(&dir, "XP", hand(r"C:\Windows\Media\a.wav"), hand(PACK));
        // They restored, chose a sound of their own, and applied again.
        save_with(
            &dir,
            "restore",
            hand(PACK),
            Change::Restore {
                id: first,
                values: hand(r"C:\Windows\Media\a.wav"),
            },
        );
        let own = take(&dir, "Vista", hand(MINE), hand(PACK));
        take(&dir, "7", hand(PACK), hand(PACK));

        let listed = list(&dir, Path::new(FILES)).expect("list");
        let flagged: Vec<_> = listed.iter().filter(|b| b.own_sounds).collect();
        assert_eq!(flagged.len(), 1);
        assert_eq!(flagged[0].id, own);
        assert_eq!(listed[0].pack_name.as_deref(), Some("7"), "newest first");
        assert!(own_sounds(&dir, Path::new(FILES)).expect("own")[0]
            .same_sound(&sound("SystemHand", MINE)));
        let _ = std::fs::remove_dir_all(&dir);
    }

    /// Nothing in these states points at Chimer's folder, and still none of
    /// them is what the person had.
    #[test]
    fn a_pack_without_files_of_its_own_is_not_the_persons_sounds() {
        let dir = temp_dir("own-silent");
        let scheme = |hand: &str, beep: &str| vec![sound("SystemHand", hand), sound("Beep", beep)];
        let mine = take(&dir, "XP", scheme(MINE, MINE), scheme(PACK, PACK));
        take(&dir, "Silence", scheme(PACK, PACK), scheme("", ""));
        take(&dir, "98", scheme("", ""), scheme(PACK, PACK));
        assert_eq!(own_id(&dir).as_ref(), Some(&mine));

        // Going back to the silent state doesn't make it theirs either.
        let silent = list(&dir, Path::new(FILES)).expect("list")[0].id.clone();
        save_with(
            &dir,
            "restore",
            scheme(PACK, PACK),
            Change::Restore {
                id: silent,
                values: scheme("", ""),
            },
        );
        take(&dir, "7", scheme("", ""), scheme(PACK, PACK));
        assert_eq!(own_id(&dir).as_ref(), Some(&mine));

        // Picking a whole other scheme in the Windows Sound panel does.
        let windows = r"C:\Windows\Media\a.wav";
        let later = take(&dir, "10", scheme(windows, windows), scheme(PACK, PACK));
        assert_eq!(own_id(&dir), Some(later));
        let _ = std::fs::remove_dir_all(&dir);
    }

    /// Custom packs in 0.5.0 pointed straight at the chosen files.
    #[test]
    fn a_custom_pack_from_0_5_0_is_not_the_persons_sounds() {
        let dir = temp_dir("own-legacy");
        let hand = |path: &str| vec![sound("SystemHand", path)];
        let mine = take_like_0_5_0(&dir, "My pack", hand(MINE));
        take(&dir, "XP", hand(r"D:\anywhere\custom.wav"), hand(PACK));
        assert_eq!(own_id(&dir), Some(mine));
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn what_chimer_wrote_is_told_from_what_was_chosen_later() {
        let dir = temp_dir("now");
        let files = Path::new(FILES);
        let keys = |now: &[EventSnapshot]| {
            let mut keys: Vec<_> = put_there_by_chimer(&dir, files, now).into_iter().collect();
            keys.sort();
            keys
        };
        let before = vec![
            sound("A", MINE),
            sound("B", MINE),
            sound("C", ""),
            sound("D", MINE),
        ];
        let wrote = vec![sound("A", PACK), sound("B", ""), sound("C", "")];
        take(&dir, "XP", before, wrote);

        // B was silenced by the pack; C was already silent; D was never touched.
        let now = [
            sound("A", PACK),
            sound("B", ""),
            sound("C", ""),
            sound("D", ""),
        ];
        assert_eq!(keys(&now), [r".default\a", r".default\b"]);
        // A silenced by hand after the pack had given it a sound.
        let now = [
            sound("A", ""),
            sound("B", MINE),
            sound("C", ""),
            sound("D", MINE),
        ];
        assert!(keys(&now).is_empty());
        let _ = std::fs::remove_dir_all(&dir);
    }

    /// 0.4.0 backed up 25 events and 0.5.0 backs up 28. Restoring the 0.4.0
    /// one has to bring the other three back as well.
    #[test]
    fn events_an_old_backup_never_recorded_come_from_the_next_one() {
        let dir = temp_dir("partial");
        let first = take_like_0_5_0(&dir, "XP", vec![sound("SystemHand", MINE)]);
        take_like_0_5_0(
            &dir,
            "98",
            vec![sound("SystemHand", PACK), sound("Navigating", MINE)],
        );
        take_like_0_5_0(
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
