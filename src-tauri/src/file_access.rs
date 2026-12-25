//! Notifications are played by a part of Windows that runs in an app container,
//! like a Store app, and a container can't read a file in the user's folder
//! unless the file says so. A pack's notification sound was written to the
//! registry, passed every check and was simply never heard. `C:\Windows\Media`
//! carries the same permission, which is why Windows' own sounds play.

use std::path::Path;
use std::ptr::{null, null_mut};

use windows_sys::Win32::Foundation::{LocalFree, ERROR_SUCCESS, WIN32_ERROR};
use windows_sys::Win32::Security::Authorization::{
    ConvertStringSidToSidW, GetNamedSecurityInfoW, SetEntriesInAclW, SetNamedSecurityInfoW,
    EXPLICIT_ACCESS_W, GRANT_ACCESS, SE_FILE_OBJECT, TRUSTEE_IS_SID, TRUSTEE_W,
};
use windows_sys::Win32::Security::{
    ACL, DACL_SECURITY_INFORMATION, PSECURITY_DESCRIPTOR, PSID, SUB_CONTAINERS_AND_OBJECTS_INHERIT,
};
use windows_sys::Win32::Storage::FileSystem::{FILE_GENERIC_EXECUTE, FILE_GENERIC_READ};

/// "All application packages" and "All restricted application packages". By
/// number, because the names are translated.
const APP_CONTAINERS: [&str; 2] = ["S-1-15-2-1", "S-1-15-2-2"];

/// Memory Windows allocated and expects back.
struct Local(*mut core::ffi::c_void);

impl Drop for Local {
    fn drop(&mut self) {
        if !self.0.is_null() {
            unsafe { LocalFree(self.0) };
        }
    }
}

fn wide(text: &std::ffi::OsStr) -> Vec<u16> {
    use std::os::windows::ffi::OsStrExt;
    text.encode_wide().chain([0]).collect()
}

fn check(code: WIN32_ERROR) -> std::io::Result<()> {
    match code {
        ERROR_SUCCESS => Ok(()),
        code => Err(std::io::Error::from_raw_os_error(code as i32)),
    }
}

/// Lets app containers read `folder`, what is in it and what is put in it later.
/// Only adds a read permission: whoever could read or write before still can.
/// Doing it again changes nothing.
pub fn let_notifications_read(folder: &Path) -> std::io::Result<()> {
    let path = wide(folder.as_os_str());

    let mut sids = Vec::new();
    for sid in APP_CONTAINERS {
        let mut out: PSID = null_mut();
        if unsafe { ConvertStringSidToSidW(wide(sid.as_ref()).as_ptr(), &mut out) } == 0 {
            return Err(std::io::Error::last_os_error());
        }
        sids.push(Local(out));
    }
    let entries: Vec<EXPLICIT_ACCESS_W> = sids
        .iter()
        .map(|sid| EXPLICIT_ACCESS_W {
            grfAccessPermissions: FILE_GENERIC_READ | FILE_GENERIC_EXECUTE,
            grfAccessMode: GRANT_ACCESS,
            grfInheritance: SUB_CONTAINERS_AND_OBJECTS_INHERIT,
            Trustee: TRUSTEE_W {
                TrusteeForm: TRUSTEE_IS_SID,
                ptstrName: sid.0.cast(),
                ..unsafe { std::mem::zeroed() }
            },
        })
        .collect();

    let mut current: *mut ACL = null_mut();
    let mut descriptor: PSECURITY_DESCRIPTOR = null_mut();
    check(unsafe {
        GetNamedSecurityInfoW(
            path.as_ptr(),
            SE_FILE_OBJECT,
            DACL_SECURITY_INFORMATION,
            null_mut(),
            null_mut(),
            &mut current,
            null_mut(),
            &mut descriptor,
        )
    })?;
    // `current` points inside the descriptor, so this has to outlive its use.
    let _descriptor = Local(descriptor);
    // No list at all means everyone may do everything, as on a disk without
    // permissions. A list with only our entries would lock the person out.
    if current.is_null() {
        return Ok(());
    }

    let mut merged: *mut ACL = null_mut();
    check(unsafe {
        SetEntriesInAclW(entries.len() as u32, entries.as_ptr(), current, &mut merged)
    })?;
    let merged = Local(merged.cast());

    check(unsafe {
        SetNamedSecurityInfoW(
            path.as_ptr(),
            SE_FILE_OBJECT,
            DACL_SECURITY_INFORMATION,
            null_mut(),
            null_mut(),
            merged.0.cast(),
            null(),
        )
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    /// The permissions of a file, in the notation that isn't translated.
    fn permissions(path: &Path) -> String {
        let out = std::env::temp_dir().join(format!("chimer-acl-{}.txt", std::process::id()));
        let status = std::process::Command::new("icacls")
            .args([path.as_os_str(), "/save".as_ref(), out.as_os_str()])
            .output()
            .expect("icacls");
        assert!(status.status.success());
        let bytes = std::fs::read(&out).expect("saved");
        let _ = std::fs::remove_file(&out);
        let units: Vec<u16> = bytes
            .as_chunks::<2>()
            .0
            .iter()
            .map(|pair| u16::from_le_bytes(*pair))
            .collect();
        String::from_utf16_lossy(&units)
    }

    /// Who may do what, without the mark that says it came from the folder above:
    /// Windows adds the mark when it passes a permission down.
    fn entries(permissions: &str) -> Vec<(&str, &str)> {
        permissions
            .split('(')
            .skip(1)
            .filter_map(|entry| {
                let (kind, rest) = entry.split(')').next()?.split_once(';')?;
                Some((kind, rest.split_once(';')?.1))
            })
            .collect()
    }

    #[test]
    fn old_and_new_sounds_become_readable_and_nothing_else_changes() {
        let root = std::env::temp_dir().join("chimer é ção acesso");
        let _ = std::fs::remove_dir_all(&root);
        std::fs::create_dir_all(root.join("xp")).expect("dirs");
        let old = root.join(r"xp\old.wav");
        std::fs::write(&old, "x").expect("write");
        let before = permissions(&old);
        assert!(!before.contains(";;;AC)"), "already open: {before}");

        let_notifications_read(&root).expect("grant");
        let_notifications_read(&root).expect("grant again");
        let new = root.join(r"xp\new.wav");
        std::fs::write(&new, "x").expect("write");

        for file in [&old, &new] {
            let now = permissions(file);
            // 0x1200a9 is read and execute, and nothing more.
            for who in ["AC", "S-1-15-2-2"] {
                assert_eq!(
                    now.matches(&format!(";0x1200a9;;;{who})")).count(),
                    1,
                    "{who} in {now}"
                );
            }
            for entry in entries(&before) {
                assert!(entries(&now).contains(&entry), "lost {entry:?} in {now}");
            }
        }
        std::fs::remove_dir_all(&root).expect("clean up");
    }
}
