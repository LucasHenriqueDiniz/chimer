pub mod backups;
pub mod file_access;
pub mod pack_download;
mod rest;
pub mod sound_file;
pub mod windows_sound;

use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};

use backups::{BackupSummary, Change};
use sound_file::AppError;
use windows_sound::{EventSnapshot, SoundEvent};

#[tauri::command]
fn scan_events() -> Result<Vec<SoundEvent>, String> {
    windows_sound::list_events().map_err(|e| e.to_string())
}

#[tauri::command]
async fn download_pack_asset(
    url: String,
    pack_id: String,
    file_name: String,
) -> Result<String, AppError> {
    let packs = data_dirs().map_err(storage)?.packs;
    pack_download::download_asset(&packs, url, pack_id, file_name).await
}

/// Answers at the moment the person picks a file, not when they apply.
#[tauri::command(async)]
fn check_sound(path: String) -> Result<(), AppError> {
    sound_file::check(Path::new(&path))
}

#[tauri::command(async)]
fn import_sound(path: String) -> Result<String, AppError> {
    let packs = data_dirs().map_err(storage)?.packs;
    sound_file::import(&packs, Path::new(&path)).map(|copy| copy.to_string_lossy().into_owned())
}

/// Lets the person hear a file of their own before it goes into Windows. The
/// webview can't open files, and this gives it nothing but sounds.
#[tauri::command(async)]
fn read_sound(path: String) -> Result<tauri::ipc::Response, AppError> {
    let packs = data_dirs().map_err(storage)?.packs;
    sound_file::read(&packs, Path::new(&path)).map(tauri::ipc::Response::new)
}

fn storage(detail: String) -> AppError {
    AppError::new("disk", detail)
}

fn registry(detail: String) -> AppError {
    AppError::new("registry", detail)
}

#[derive(Debug, Deserialize)]
pub struct ApplyEntry {
    pub app: String,
    pub event: String,
    /// "pack" | "default" | "disabled"
    pub action: String,
    /// Absolute local path, required when action is "pack".
    pub wav_path: Option<String>,
}

impl ApplyEntry {
    /// The event as this entry will leave it.
    fn outcome(&self) -> EventSnapshot {
        match self.action.as_str() {
            "pack" => EventSnapshot::once_playing(
                &self.app,
                &self.event,
                self.wav_path.as_deref().unwrap_or_default(),
            ),
            "default" => EventSnapshot::once_default(&self.app, &self.event),
            _ => EventSnapshot::once_silent(&self.app, &self.event),
        }
    }
}

#[derive(Debug, Serialize)]
pub struct ApplyPackResult {
    pub applied: usize,
    pub backup_id: String,
}

/// Where this app keeps what belongs to the person: their backups and the
/// sound files the registry points at. Built by hand rather than from an
/// `AppHandle` because the uninstaller needs it with no window running.
struct DataDirs {
    backups: PathBuf,
    packs: PathBuf,
}

const BUNDLE_ID: &str = "com.sounddeck.app";

fn data_dirs() -> Result<DataDirs, String> {
    let base = dirs::data_dir()
        .ok_or("Windows did not report an application data folder.")?
        .join(BUNDLE_ID);
    Ok(DataDirs {
        backups: base.join("backups"),
        packs: base.join("packs"),
    })
}

/// Puts events back from their snapshots and names the ones that would not go.
fn put_back<'a>(snapshots: impl Iterator<Item = &'a EventSnapshot>) -> (usize, Vec<String>) {
    let mut restored = 0;
    let mut failures = Vec::new();
    for snapshot in snapshots {
        if !windows_sound::event_exists(&snapshot.app, &snapshot.event) {
            continue;
        }
        // Keeps going after a failure: this is the person's way back, so
        // restoring most of it beats stopping at the first bad event.
        match windows_sound::restore_sound(snapshot) {
            Ok(()) => restored += 1,
            Err(err) => failures.push(format!("{}\\{}: {err}", snapshot.app, snapshot.event)),
        }
    }
    (restored, failures)
}

/// Applies a whole pack in one pass: persist a backup of the entire scheme,
/// then write. If any write fails the already-written events are rolled back
/// from their snapshots, so the scheme is never left half-applied — the
/// alternative would strand the user between two packs with no way back short
/// of restoring a backup by hand.
///
/// The backup is not optional. It used to be a switch in the dialog, and
/// turning it off once was enough to lose the original sounds for good.
///
/// Takes the backups directory rather than an `AppHandle` so the whole
/// snapshot → backup → write → rollback cycle is testable without a running
/// Tauri app.
pub fn apply_pack_to_registry(
    backups_dir: &Path,
    entries: Vec<ApplyEntry>,
    backup_label: String,
    pack_name: Option<String>,
    created_at: String,
) -> Result<ApplyPackResult, AppError> {
    if entries.is_empty() {
        return Err(registry("No events to apply.".to_string()));
    }
    for entry in &entries {
        match entry.action.as_str() {
            "pack" => {
                let path = entry
                    .wav_path
                    .as_deref()
                    .filter(|p| !p.is_empty())
                    .ok_or_else(|| {
                        AppError::new("file-missing", format!("{}\\{}", entry.app, entry.event))
                    })?;
                sound_file::check(Path::new(path))?;
            }
            "default" | "disabled" => {}
            other => return Err(registry(format!("Unknown action: {other}"))),
        }
    }

    let snapshots: Vec<EventSnapshot> = entries
        .iter()
        .map(|e| windows_sound::snapshot_event(&e.app, &e.event))
        .collect();

    let backup_id = backups::save(
        backups_dir,
        created_at,
        backup_label,
        pack_name,
        windows_sound::snapshot_all().map_err(|e| registry(e.to_string()))?,
        Change::Apply(entries.iter().map(ApplyEntry::outcome).collect()),
    )
    .map_err(|e| AppError::new("backup", e))?
    .id;

    for (index, entry) in entries.iter().enumerate() {
        let result = match entry.action.as_str() {
            "pack" => windows_sound::apply_sound(
                &entry.app,
                &entry.event,
                entry.wav_path.as_deref().unwrap_or_default(),
            )
            .map(|_| ()),
            "default" => windows_sound::apply_windows_default(&entry.app, &entry.event),
            _ => windows_sound::disable_sound(&entry.app, &entry.event),
        };

        if let Err(err) = result {
            let (_, failures) = put_back(snapshots.iter().take(index));
            let outcome = if failures.is_empty() {
                "Previous sounds were restored.".to_string()
            } else {
                format!("Could not put back: {}.", failures.join("; "))
            };
            return Err(registry(format!(
                "Failed on {}\\{}: {err}. {outcome}",
                entry.app, entry.event
            )));
        }
    }

    Ok(ApplyPackResult {
        applied: entries.len(),
        backup_id,
    })
}

#[tauri::command]
fn apply_sound_pack(
    entries: Vec<ApplyEntry>,
    backup_label: String,
    pack_name: Option<String>,
    created_at: String,
) -> Result<ApplyPackResult, AppError> {
    apply_pack_to_registry(
        &data_dirs().map_err(storage)?.backups,
        entries,
        backup_label,
        pack_name,
        created_at,
    )
}

#[tauri::command]
fn list_backups() -> Result<Vec<BackupSummary>, String> {
    let dirs = data_dirs()?;
    backups::list(&dirs.backups, &dirs.packs)
}

/// Brings the scheme back to a backup, after saving the one it replaces:
/// without that, sounds changed since the last apply were gone for good.
/// Split out for the same testability reason as `apply_pack_to_registry`.
pub fn restore_backup_from(
    backups_dir: &Path,
    id: &str,
    label: String,
    created_at: String,
) -> Result<usize, String> {
    let target = backups::read(backups_dir, id)?;

    if target
        .iter()
        .any(|s| windows_sound::event_exists(&s.app, &s.event) && !s.is_current())
    {
        backups::save(
            backups_dir,
            created_at,
            label,
            None,
            windows_sound::snapshot_all().map_err(|e| e.to_string())?,
            Change::Restore {
                id: id.to_string(),
                values: target.clone(),
            },
        )?;
    }

    let (restored, failures) = put_back(target.iter());
    if failures.is_empty() {
        Ok(restored)
    } else {
        Err(format!(
            "Restored {restored} of {}. Failed: {}",
            target.len(),
            failures.join("; ")
        ))
    }
}

#[tauri::command]
fn restore_backup(id: String, label: String, created_at: String) -> Result<usize, String> {
    restore_backup_from(&data_dirs()?.backups, &id, label, created_at)
}

/// Gives Windows back the sounds from before Chimer, for the uninstaller. The
/// files the registry points at belong to this app, so leaving them applied
/// means either a scheme that can no longer be undone or, once the data folder
/// is deleted, a PC that has gone silent.
///
/// An event changed after the pack was applied is the person's choice, and stays.
pub fn put_back_own_sounds(backups_dir: &Path, packs_dir: &Path) -> Vec<String> {
    let now = windows_sound::snapshot_all().unwrap_or_default();
    let chimers = backups::put_there_by_chimer(backups_dir, packs_dir, &now);
    let own = backups::own_sounds(backups_dir, packs_dir).unwrap_or_default();
    let (_, mut failures) = put_back(own.iter().filter(|s| {
        let now = windows_sound::snapshot_event(&s.app, &s.event);
        // Sounding the same is not being the same: an event with no Windows
        // sound goes from an empty value to no value at all when a pack leaves
        // it alone. Whoever chose it, the exact old form can't be wrong.
        if now.same_sound(s) {
            return !s.is_current();
        }
        // The second half is for what 0.5.0 left behind, where a file of the
        // person's own could be either a custom pack or a later choice. The
        // file is theirs in both cases, so it can stay.
        chimers.contains(&s.key())
            && (now.uses(packs_dir) || windows_sound::is_silent_or_default(&s.app, &s.event))
    }));

    // Whatever no backup could answer for goes to the Windows sound.
    for left in windows_sound::snapshot_all().unwrap_or_default() {
        if left.uses(packs_dir) {
            if let Err(err) = windows_sound::apply_windows_default(&left.app, &left.event) {
                failures.push(format!("{}\\{}: {err}", left.app, left.event));
            }
        }
    }
    failures
}

fn scheme_has_chimers_sounds(dirs: &DataDirs) -> bool {
    windows_sound::snapshot_all()
        .is_ok_and(|now| !backups::put_there_by_chimer(&dirs.backups, &dirs.packs, &now).is_empty())
}

/// Windows remembers the icon a file had and goes on drawing the old one after an
/// update, restarts included, until it hears this. It has to come from here: said
/// by the installer, a 32-bit program, a 64-bit Windows ignores it.
fn show_new_icon() {
    use std::os::windows::ffi::OsStrExt;
    use windows_sys::Win32::UI::Shell::{
        SHChangeNotify, SHCNE_ASSOCCHANGED, SHCNE_UPDATEITEM, SHCNF_FLUSH, SHCNF_PATHW,
    };
    // Windows 11 keeps a drawing of its own for what is pinned to the taskbar, and
    // only makes it again when that very shortcut is said to have changed.
    let pinned: Option<Vec<u16>> = dirs::config_dir()
        .map(|dir| {
            dir.join(r"Microsoft\Internet Explorer\Quick Launch\User Pinned\TaskBar\Chimer.lnk")
        })
        .filter(|shortcut| shortcut.exists())
        .map(|shortcut| shortcut.as_os_str().encode_wide().chain([0]).collect());
    // Twice, because it only works on what is already drawn, and the installer may
    // have made the desktop shortcut a moment ago.
    for wait in [0, 3] {
        std::thread::sleep(std::time::Duration::from_secs(wait));
        unsafe {
            SHChangeNotify(
                SHCNE_ASSOCCHANGED as i32,
                SHCNF_FLUSH,
                std::ptr::null(),
                std::ptr::null(),
            );
            if let Some(shortcut) = &pinned {
                SHChangeNotify(
                    SHCNE_UPDATEITEM as i32,
                    SHCNF_PATHW | SHCNF_FLUSH,
                    shortcut.as_ptr().cast(),
                    std::ptr::null(),
                );
            }
        }
    }
}

/// What the installers and uninstallers ask of the program, answered through the
/// exit code and without opening a window. Returns `None` for a normal launch.
///
/// - `--show-new-icon`: always 0.
/// - `--uses-sounds`: 10 when the scheme has something Chimer put there, 0 if not.
/// - `--put-back-sounds`: 0 when done, 1 if some event would not change.
pub fn run_installer_step() -> Option<i32> {
    let step = std::env::args().nth(1)?;
    if step == "--show-new-icon" {
        show_new_icon();
        return Some(0);
    }
    if step != "--uses-sounds" && step != "--put-back-sounds" {
        return None;
    }
    let Ok(dirs) = data_dirs() else {
        return Some(1);
    };
    Some(if step == "--uses-sounds" {
        if scheme_has_chimers_sounds(&dirs) {
            10
        } else {
            0
        }
    } else {
        i32::from(!put_back_own_sounds(&dirs.backups, &dirs.packs).is_empty())
    })
}

/// Here and not when a pack is applied, so the sounds an earlier version left in
/// use are heard too.
fn open_packs_to_notifications() {
    let Ok(dirs) = data_dirs() else { return };
    let opened = std::fs::create_dir_all(&dirs.packs)
        .and_then(|()| file_access::let_notifications_read(&dirs.packs));
    // Every other sound still plays, so this is no reason not to open.
    if let Err(err) = opened {
        eprintln!("notifications won't play pack sounds: {err}");
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    open_packs_to_notifications();
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .on_window_event(rest::when_minimized)
        .invoke_handler(tauri::generate_handler![
            scan_events,
            download_pack_asset,
            check_sound,
            import_sound,
            read_sound,
            apply_sound_pack,
            list_backups,
            restore_backup
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

#[cfg(test)]
mod apply_tests {
    use super::*;
    use windows_sound::{get_current_sound, snapshot_all, snapshot_event};

    const PROBE: &str = r"C:\Windows\Media\Windows Ding.wav";
    const HAND: &str = "SystemHand";
    const CONNECT: &str = "DeviceConnect";
    const ASTERISK: &str = "SystemAsterisk";

    /// A temporary app data folder, and the whole scheme put back afterwards
    /// even when an assertion fails halfway.
    struct Sandbox {
        root: PathBuf,
        before: Vec<EventSnapshot>,
    }

    impl Sandbox {
        fn new(tag: &str) -> Self {
            let root = std::env::temp_dir().join(format!("chimer é ção {tag}"));
            let _ = std::fs::remove_dir_all(&root);
            std::fs::create_dir_all(root.join(r"packs\xp")).expect("dirs");
            Self {
                root,
                before: snapshot_all().expect("registry readable"),
            }
        }

        fn backups(&self) -> PathBuf {
            self.root.join("backups")
        }

        fn packs(&self) -> PathBuf {
            self.root.join("packs")
        }

        /// A file Chimer would have downloaded for a pack.
        fn pack_file(&self, name: &str) -> String {
            let path = self.packs().join("xp").join(name);
            std::fs::copy(PROBE, &path).expect("copy probe");
            path.to_string_lossy().into_owned()
        }

        fn apply(&self, pack: &str, events: &[(&str, &str)]) -> ApplyPackResult {
            let entries = events
                .iter()
                .map(|(event, what)| ApplyEntry {
                    app: ".Default".into(),
                    event: (*event).into(),
                    action: match *what {
                        "default" | "disabled" => (*what).into(),
                        _ => "pack".into(),
                    },
                    wav_path: Some((*what).into()),
                })
                .collect();
            apply_pack_to_registry(
                &self.backups(),
                entries,
                format!("Before applying {pack}"),
                Some(pack.into()),
                "2026-12-25T10:00:00.000Z".into(),
            )
            .expect("apply")
        }

        fn in_use(&self) -> bool {
            let now = snapshot_all().expect("registry readable");
            now.iter().any(|s| s.uses(&self.packs()))
        }

        fn restore(&self, id: &str) -> usize {
            restore_backup_from(
                &self.backups(),
                id,
                "Before restoring".into(),
                "2026-12-25T11:00:00.000Z".into(),
            )
            .expect("restore")
        }

        fn listed(&self) -> Vec<BackupSummary> {
            backups::list(&self.backups(), &self.packs()).expect("list")
        }
    }

    impl Drop for Sandbox {
        fn drop(&mut self) {
            for snapshot in &self.before {
                let _ = windows_sound::restore_sound(snapshot);
            }
            let _ = std::fs::remove_dir_all(&self.root);
        }
    }

    fn playing(event: &str) -> Option<String> {
        get_current_sound(".Default", event)
    }

    fn assert_same_scheme(expected: &[EventSnapshot]) {
        let different: Vec<String> = expected
            .iter()
            .filter(|s| !s.is_current())
            .map(|s| s.key())
            .collect();
        assert!(
            different.is_empty(),
            "not back to how it was: {different:?}"
        );
    }

    #[test]
    #[ignore = "writes to the live HKCU sound scheme"]
    fn the_first_backup_survives_other_packs_and_brings_everything_back() {
        let sandbox = Sandbox::new("round-trip");
        let mine = sandbox.root.join("olá meu som.wav");
        std::fs::copy(PROBE, &mine).expect("copy probe");
        let mine = mine.to_string_lossy().into_owned();
        // The person's own choices: a sound of theirs and a silence.
        windows_sound::apply_sound(".Default", ASTERISK, &mine).expect("own sound");
        windows_sound::disable_sound(".Default", CONNECT).expect("own silence");
        let original = snapshot_all().expect("snapshot");

        let a = sandbox.pack_file("a.wav");
        let first = sandbox.apply("XP", &[(ASTERISK, &a), (HAND, "disabled")]);
        assert_eq!(first.applied, 2);
        assert_eq!(playing(ASTERISK), Some(a.clone()));
        assert_eq!(playing(HAND), None);
        // The second pack writes an event the first one never touched.
        sandbox.apply("98", &[(ASTERISK, "default"), (CONNECT, &a)]);

        let listed = sandbox.listed();
        assert_eq!(listed.len(), 2);
        assert_eq!(listed[1].id, first.backup_id);
        assert!(listed[1].own_sounds && !listed[0].own_sounds);
        assert_eq!(
            listed[1].event_count,
            original.len(),
            "a backup holds the whole scheme"
        );

        sandbox.restore(&first.backup_id);
        assert_same_scheme(&original);
        assert_eq!(playing(ASTERISK), Some(mine));
    }

    #[test]
    #[ignore = "writes to the live HKCU sound scheme"]
    fn restoring_saves_what_it_replaces_and_only_when_something_changes() {
        let sandbox = Sandbox::new("restore-saves");
        let a = sandbox.pack_file("a.wav");
        let first = sandbox.apply("XP", &[(ASTERISK, &a)]).backup_id;
        // Changed by hand in the Windows Sound panel, after the pack.
        windows_sound::apply_sound(".Default", CONNECT, PROBE).expect("own sound");

        sandbox.restore(&first);
        let listed = sandbox.listed();
        assert_eq!(listed.len(), 2);
        assert_eq!(listed[0].kind, backups::BackupKind::BeforeRestore);

        sandbox.restore(&listed[0].id);
        assert_eq!(playing(CONNECT).as_deref(), Some(PROBE));
        assert_eq!(playing(ASTERISK), Some(a));

        let count = sandbox.listed().len();
        let newest = sandbox.listed()[1].id.clone();
        sandbox.restore(&newest);
        assert_eq!(
            sandbox.listed().len(),
            count,
            "nothing changed, nothing to save"
        );
    }

    #[test]
    #[ignore = "writes to the live HKCU sound scheme"]
    fn uninstalling_puts_back_the_sounds_from_before() {
        let sandbox = Sandbox::new("uninstall");
        windows_sound::apply_sound(".Default", ASTERISK, PROBE).expect("own sound");
        let original = snapshot_all().expect("snapshot");
        let a = sandbox.pack_file("a.wav");
        sandbox.apply("XP", &[(ASTERISK, &a), (HAND, &a), (CONNECT, "disabled")]);
        sandbox.apply("98", &[(ASTERISK, "default"), (HAND, &a), (CONNECT, &a)]);

        assert!(sandbox.in_use());
        assert!(put_back_own_sounds(&sandbox.backups(), &sandbox.packs()).is_empty());
        assert!(!sandbox.in_use());
        assert_same_scheme(&original);
    }

    /// Many events have an empty value and no Windows sound to go back to. A
    /// pack that leaves one alone removes the value: just as silent, not the same.
    #[test]
    #[ignore = "writes to the live HKCU sound scheme"]
    fn uninstalling_puts_back_an_empty_value_as_an_empty_value() {
        const QUIET: &str = "ChimerTestQuiet";
        let sandbox = Sandbox::new("uninstall-empty");
        windows_sound::disable_sound(".Default", QUIET).expect("quiet event");
        let original = snapshot_event(".Default", QUIET);
        let a = sandbox.pack_file("a.wav");
        sandbox.apply("XP", &[(ASTERISK, &a), (QUIET, "default")]);
        let applied = original.is_current();

        let failures = put_back_own_sounds(&sandbox.backups(), &sandbox.packs());
        let back = original.is_current();
        windows_registry::CURRENT_USER
            .remove_tree(format!(r"AppEvents\Schemes\Apps\.Default\{QUIET}"))
            .expect("clean up");
        assert!(!applied, "the pack should have removed the value");
        assert!(failures.is_empty());
        assert!(back, "still without the empty value it had");
    }

    #[test]
    #[ignore = "writes to the live HKCU sound scheme"]
    fn uninstalling_keeps_a_sound_chosen_after_the_pack() {
        let sandbox = Sandbox::new("uninstall-keeps");
        let a = sandbox.pack_file("a.wav");
        sandbox.apply("XP", &[(ASTERISK, &a), (HAND, &a)]);
        windows_sound::apply_sound(".Default", HAND, PROBE).expect("later choice");

        put_back_own_sounds(&sandbox.backups(), &sandbox.packs());
        assert_eq!(playing(HAND).as_deref(), Some(PROBE));
        assert_ne!(playing(ASTERISK), Some(a));
    }

    #[test]
    #[ignore = "writes to the live HKCU sound scheme"]
    fn uninstalling_keeps_a_silence_chosen_after_the_pack() {
        let sandbox = Sandbox::new("uninstall-keeps-silence");
        windows_sound::apply_sound(".Default", HAND, PROBE).expect("own sound");
        let a = sandbox.pack_file("a.wav");
        sandbox.apply("XP", &[(ASTERISK, &a), (HAND, &a)]);
        windows_sound::disable_sound(".Default", HAND).expect("later choice");

        put_back_own_sounds(&sandbox.backups(), &sandbox.packs());
        assert_eq!(playing(HAND), None);
        assert!(!sandbox.in_use());
    }

    /// A pack can be nothing but silences, and then no file gives it away.
    #[test]
    #[ignore = "writes to the live HKCU sound scheme"]
    fn uninstalling_undoes_a_pack_made_of_silence() {
        let sandbox = Sandbox::new("uninstall-silence");
        windows_sound::apply_sound(".Default", ASTERISK, PROBE).expect("own sound");
        windows_sound::apply_sound(".Default", HAND, PROBE).expect("own sound");
        let original = snapshot_all().expect("snapshot");
        let a = sandbox.pack_file("a.wav");
        sandbox.apply("XP", &[(ASTERISK, &a), (HAND, "default")]);
        sandbox.apply("Quiet", &[(ASTERISK, "disabled"), (HAND, "disabled")]);
        let quiet = sandbox.apply("98", &[(ASTERISK, &a), (HAND, &a)]).backup_id;
        assert!(sandbox.listed()[2].own_sounds, "the first one is theirs");
        sandbox.restore(&quiet);
        assert!(!sandbox.in_use());

        assert!(put_back_own_sounds(&sandbox.backups(), &sandbox.packs()).is_empty());
        assert_same_scheme(&original);
    }

    /// Someone who turned the old backup switch off has nothing to go back to.
    /// Windows' own sound is better than a path to a deleted file.
    #[test]
    #[ignore = "writes to the live HKCU sound scheme"]
    fn uninstalling_without_any_backup_falls_back_to_windows() {
        let sandbox = Sandbox::new("uninstall-no-backup");
        let a = sandbox.pack_file("a.wav");
        windows_sound::apply_sound(".Default", HAND, &a).expect("apply");

        assert!(put_back_own_sounds(&sandbox.backups(), &sandbox.packs()).is_empty());
        assert!(!sandbox.in_use());
        assert!(windows_sound::is_silent_or_default(".Default", HAND));
    }

    #[test]
    #[ignore = "writes to the live HKCU sound scheme"]
    fn uninstalling_changes_nothing_when_no_pack_is_applied() {
        let sandbox = Sandbox::new("uninstall-idle");
        let a = sandbox.pack_file("a.wav");
        let first = sandbox.apply("XP", &[(HAND, &a)]).backup_id;
        sandbox.restore(&first);
        windows_sound::disable_sound(".Default", HAND).expect("own silence, later");

        put_back_own_sounds(&sandbox.backups(), &sandbox.packs());
        assert_eq!(playing(HAND), None);
    }

    /// Restoring a sound of a program that is gone must not invent its keys.
    #[test]
    #[ignore = "writes to the live HKCU sound scheme"]
    fn restoring_skips_events_windows_no_longer_has() {
        let sandbox = Sandbox::new("gone");
        let gone = EventSnapshot {
            app: "ChimerTestProgram".into(),
            event: "Gone".into(),
            previous_sound: Some(PROBE.into()),
            previous_raw: None,
        };
        let id = backups::save(
            &sandbox.backups(),
            "2026-12-25T10:00:00.000Z".into(),
            "Old".into(),
            None,
            vec![gone, snapshot_event(".Default", HAND)],
            Change::Apply(Vec::new()),
        )
        .expect("save")
        .id;

        assert_eq!(sandbox.restore(&id), 1);
        assert!(!windows_sound::event_exists("ChimerTestProgram", "Gone"));
    }

    /// A missing .wav must abort before anything is written, not halfway.
    #[test]
    #[ignore = "reads the live HKCU sound scheme"]
    fn missing_wav_aborts_without_writing() {
        let sandbox = Sandbox::new("missing-wav");
        let before = snapshot_all().expect("snapshot");
        let err = apply_pack_to_registry(
            &sandbox.backups(),
            vec![ApplyEntry {
                app: ".Default".into(),
                event: HAND.into(),
                action: "pack".into(),
                wav_path: Some(r"C:\definitely\not\here.wav".into()),
            }],
            "Should not exist".into(),
            None,
            "2026-12-25T10:00:00.000Z".into(),
        )
        .expect_err("apply must fail when the wav is missing");
        assert_eq!(err.code, "file-missing");
        assert_same_scheme(&before);
        assert!(
            sandbox.listed().is_empty(),
            "no backup should be written when validation fails"
        );
    }
}
