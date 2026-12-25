// The .wav files Chimer hands to Windows: what counts as one, and how they get
// into the app's own folder.
//
// Windows says nothing when an event points at a file it cannot play. The
// event just goes quiet, so a bad file has to be caught here, while there is
// still someone to tell.

use std::ffi::OsStr;
use std::fs::File;
use std::io::{Read, Seek, SeekFrom, Write};
use std::path::{Path, PathBuf};

use serde::Serialize;

/// Windows loads the whole file into memory to play it. This is about ten
/// minutes of CD-quality stereo, far beyond any real event sound.
pub const MAX_BYTES: u64 = 100 * 1024 * 1024;

/// An error the interface can explain. `code` picks the translated sentence
/// and `detail` is the part only a developer wants.
#[derive(Debug, Serialize, Clone, PartialEq, Eq)]
pub struct AppError {
    pub code: &'static str,
    pub detail: String,
}

impl AppError {
    pub fn new(code: &'static str, detail: impl Into<String>) -> Self {
        Self {
            code,
            detail: detail.into(),
        }
    }

    pub fn file_missing(path: &Path) -> Self {
        Self::new("file-missing", path.display().to_string())
    }

    fn not_wav(path: &Path) -> Self {
        Self::new("not-wav", path.display().to_string())
    }

    fn disk(err: &std::io::Error) -> Self {
        Self::new("disk", err.to_string())
    }
}

/// Walks the RIFF chunks looking for the two every playable .wav has. The
/// sizes in the header are not trusted beyond that: real files get them wrong
/// (one of the published Vista sounds is 860 bytes shorter than it claims) and
/// Windows plays them anyway.
fn is_wav(source: &mut (impl Read + Seek), length: u64) -> std::io::Result<bool> {
    let mut head = [0u8; 12];
    if length < 44 {
        return Ok(false);
    }
    source.read_exact(&mut head)?;
    if &head[..4] != b"RIFF" || &head[8..] != b"WAVE" {
        return Ok(false);
    }

    let mut at = 12u64;
    let mut has_format = false;
    while at + 8 <= length {
        source.seek(SeekFrom::Start(at))?;
        let mut chunk = [0u8; 8];
        source.read_exact(&mut chunk)?;
        match &chunk[..4] {
            b"fmt " => has_format = true,
            b"data" => return Ok(has_format && at + 8 < length),
            _ => {}
        }
        let size = u32::from_le_bytes([chunk[4], chunk[5], chunk[6], chunk[7]]);
        // Chunks are padded to an even length.
        at += 8 + u64::from(size) + u64::from(size & 1);
    }
    Ok(false)
}

/// Whether Windows can be expected to play this file.
pub fn check(path: &Path) -> Result<(), AppError> {
    let metadata = std::fs::metadata(path).map_err(|_| AppError::file_missing(path))?;
    if !metadata.is_file() {
        return Err(AppError::file_missing(path));
    }
    if metadata.len() > MAX_BYTES {
        return Err(AppError::new("too-big", path.display().to_string()));
    }
    let mut file = File::open(path).map_err(|e| AppError::disk(&e))?;
    match is_wav(&mut file, metadata.len()) {
        Ok(true) => Ok(()),
        Ok(false) => Err(AppError::not_wav(path)),
        Err(e) => Err(AppError::disk(&e)),
    }
}

pub fn check_bytes(name: &str, bytes: &[u8]) -> Result<(), AppError> {
    match is_wav(&mut std::io::Cursor::new(bytes), bytes.len() as u64) {
        Ok(true) => Ok(()),
        _ => Err(AppError::not_wav(Path::new(name))),
    }
}

/// Writes under a temporary name and renames at the end. A disk that fills up
/// or a PC that turns off halfway leaves nothing that looks like a finished
/// sound.
pub fn save(dest: &Path, bytes: &[u8]) -> Result<(), AppError> {
    if let Some(folder) = dest.parent() {
        std::fs::create_dir_all(folder).map_err(|e| AppError::disk(&e))?;
    }
    let mut partial = dest.as_os_str().to_owned();
    partial.push(".part");
    let partial = PathBuf::from(partial);
    File::create(&partial)
        .and_then(|mut file| file.write_all(bytes).and_then(|()| file.sync_all()))
        .and_then(|()| std::fs::rename(&partial, dest))
        .map_err(|e| {
            let _ = std::fs::remove_file(&partial);
            AppError::disk(&e)
        })
}

/// FNV-1a rather than the standard hasher because the names it gives have to
/// stay the same between versions of the app.
fn tag(bytes: impl Iterator<Item = u8>) -> String {
    let mut hash = 0xcbf2_9ce4_8422_2325_u64;
    for byte in bytes {
        hash = (hash ^ u64::from(byte)).wrapping_mul(0x0100_0000_01b3);
    }
    format!("{hash:016x}")
}

/// The newest copy made from this original, whatever it contained.
fn last_copy(custom: &Path, origin: &str, name: &OsStr) -> Option<PathBuf> {
    std::fs::read_dir(custom)
        .ok()?
        .flatten()
        .filter(|entry| entry.file_name().to_string_lossy().starts_with(origin))
        .map(|entry| entry.path().join(name))
        .filter(|copy| check(copy).is_ok())
        .max_by_key(|copy| std::fs::metadata(copy).and_then(|m| m.modified()).ok())
}

/// Copies a sound the person picked into the app's folder and returns the
/// copy. Windows used to be pointed at the original, so tidying up the
/// Downloads folder silenced the event weeks later.
///
/// A copy is never written over: backups point at it, and restoring one has to
/// bring back the sound of that day. So its folder is named after where the
/// original is, which tells apart equal names, and after what was in it.
///
/// If the original is already gone but an earlier copy exists, the copy is
/// still good.
pub fn import(packs_dir: &Path, source: &Path) -> Result<PathBuf, AppError> {
    let name = source
        .file_name()
        .ok_or_else(|| AppError::file_missing(source))?;
    let custom = packs_dir.join("custom");
    let origin = tag(source.to_string_lossy().to_lowercase().bytes());
    if !source.exists() {
        return last_copy(&custom, &origin, name).ok_or_else(|| AppError::file_missing(source));
    }
    check(source)?;
    let bytes = std::fs::read(source).map_err(|e| AppError::disk(&e))?;
    let dest = custom
        .join(format!("{origin}-{}", tag(bytes.iter().copied())))
        .join(name);
    if !std::fs::read(&dest).is_ok_and(|current| current == bytes) {
        save(&dest, &bytes)?;
    }
    Ok(dest)
}

/// What is in a sound the person picked, or in the last copy made of it when
/// the original is gone: a square that still plays in Windows should still be
/// heard here.
pub fn read(packs_dir: &Path, source: &Path) -> Result<Vec<u8>, AppError> {
    let copy = || {
        let origin = tag(source.to_string_lossy().to_lowercase().bytes());
        last_copy(&packs_dir.join("custom"), &origin, source.file_name()?)
    };
    let path = if source.exists() {
        source.to_path_buf()
    } else {
        copy().ok_or_else(|| AppError::file_missing(source))?
    };
    check(&path)?;
    std::fs::read(&path).map_err(|e| AppError::disk(&e))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn wav() -> Vec<u8> {
        let mut bytes = b"RIFF\x2c\x00\x00\x00WAVEfmt \x10\x00\x00\x00".to_vec();
        bytes.extend([1, 0, 1, 0, 0x22, 0x56, 0, 0, 0x44, 0xac, 0, 0, 2, 0, 16, 0]);
        bytes.extend(b"data\x08\x00\x00\x00");
        bytes.extend([0u8; 8]);
        bytes
    }

    fn folder(tag: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("chimer sons é ção {tag}"));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).expect("dir");
        dir
    }

    fn code(result: Result<(), AppError>) -> &'static str {
        result.expect_err("should be refused").code
    }

    #[test]
    fn refuses_what_windows_cannot_play() {
        let dir = folder("bad");
        let put = |name: &str, bytes: &[u8]| {
            let path = dir.join(name);
            std::fs::write(&path, bytes).expect("write");
            path
        };
        assert_eq!(check(&put("bom.wav", &wav())), Ok(()));
        assert_eq!(
            code(check(&put(
                "texto.wav",
                b"this is not audio at all, only a text file"
            ))),
            "not-wav"
        );
        assert_eq!(code(check(&put("vazio.wav", b""))), "not-wav");
        let mp3 = [&b"ID3\x04"[..], &[0u8; 200]].concat();
        assert_eq!(code(check(&put("musica.wav", &mp3))), "not-wav");
        assert_eq!(code(check(&put("cortado.wav", &wav()[..40]))), "not-wav");
        assert_eq!(code(check(&dir.join("nada.wav"))), "file-missing");
        assert_eq!(code(check(&dir)), "file-missing");

        let big = put("enorme.wav", &wav());
        File::options()
            .write(true)
            .open(&big)
            .and_then(|f| f.set_len(MAX_BYTES + 1))
            .expect("grow");
        assert_eq!(code(check(&big)), "too-big");
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn accepts_extra_chunks_and_a_header_that_lies_about_the_length() {
        let mut bytes = wav();
        bytes.splice(12..12, *b"LIST\x03\x00\x00\x00abc\x00");
        assert_eq!(check_bytes("lista.wav", &bytes), Ok(()));
        let mut bytes = wav();
        bytes[4..8].copy_from_slice(&u32::MAX.to_le_bytes());
        assert_eq!(check_bytes("tamanho.wav", &bytes), Ok(()));
    }

    #[test]
    fn the_copy_outlives_the_original() {
        let dir = folder("import");
        let packs = dir.join("packs");
        let source = dir.join("olá.wav");
        std::fs::write(&source, wav()).expect("write");

        let copy = import(&packs, &source).expect("import");
        assert!(copy.starts_with(&packs));
        std::fs::remove_file(&source).expect("remove");
        assert_eq!(import(&packs, &source).expect("still there"), copy);
        assert_eq!(std::fs::read(&copy).expect("read"), wav());
        assert_eq!(read(&packs, &source), Ok(wav()));
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn only_sounds_are_read() {
        let dir = folder("read");
        let packs = dir.join("packs");
        let (sound, letter) = (dir.join("som.wav"), dir.join("carta.wav"));
        std::fs::write(&sound, wav()).expect("write");
        std::fs::write(&letter, b"RIFF, but only a letter that starts like a sound").expect("write");
        assert_eq!(read(&packs, &sound), Ok(wav()));
        let refused = |path: &Path| read(&packs, path).expect_err("should be refused").code;
        assert_eq!(refused(&letter), "not-wav");
        assert_eq!(refused(&dir.join("nada.wav")), "file-missing");
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn a_changed_original_gets_a_copy_of_its_own_and_equal_names_do_not_mix() {
        let dir = folder("mix");
        let packs = dir.join("packs");
        let (a, b) = (dir.join("a"), dir.join("b"));
        std::fs::create_dir_all(&a).expect("dir");
        std::fs::create_dir_all(&b).expect("dir");
        let mut louder = wav();
        louder[44..].fill(9);
        std::fs::write(a.join("som.wav"), wav()).expect("write");
        std::fs::write(b.join("som.wav"), wav()).expect("write");

        let first = import(&packs, &a.join("som.wav")).expect("a");
        assert_ne!(first, import(&packs, &b.join("som.wav")).expect("b"));
        assert_eq!(first, import(&packs, &a.join("som.wav")).expect("again"));

        // A backup may point at the first copy, so it has to stay as it was.
        std::fs::write(a.join("som.wav"), &louder).expect("write");
        let second = import(&packs, &a.join("som.wav")).expect("changed");
        assert_ne!(first, second);
        assert_eq!(std::fs::read(&first).expect("read"), wav());
        assert_eq!(std::fs::read(&second).expect("read"), louder);
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn a_save_that_fails_leaves_nothing_behind() {
        let dir = folder("fail");
        // A folder with the final name makes the rename fail, after the write.
        let dest = dir.join("som.wav");
        std::fs::create_dir_all(dest.join("x")).expect("dir");
        assert_eq!(code(save(&dest, &wav())), "disk");
        let left: Vec<_> = std::fs::read_dir(&dir).expect("read").flatten().collect();
        assert_eq!(left.len(), 1, "only the folder itself");
        let _ = std::fs::remove_dir_all(&dir);
    }
}
