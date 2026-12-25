// Downloads a single sound-pack asset (.wav) from the catalog bucket into this
// app's own data directory. Scoped narrowly on purpose — this is not a
// general-purpose downloader:
//   - only https, only the bucket the catalog lives in
//   - pack_id/file_name must be plain path segments (no separators, no ..)
//   - the content has to be a .wav, not just the name

use std::path::Path;
use std::time::Duration;

use crate::sound_file::{self, AppError};

/// The same bucket as `VITE_PACKS_BASE_URL`. Change both together.
const CATALOG_HOST: &str = "pub-a7bb18fa003c4b529e764f1c308a7146.r2.dev";

/// Long enough for the largest published sound (1.1 MB) on a bad connection,
/// short enough that a stalled one ends in a message instead of a progress bar
/// that never moves.
const TIMEOUT: Duration = Duration::from_secs(60);

fn is_safe_segment(segment: &str) -> bool {
    !segment.is_empty()
        && !segment
            .chars()
            .any(|c| c.is_control() || r#"/\:*?"<>|"#.contains(c))
        && segment != "."
        && segment != ".."
}

fn refuse(detail: impl Into<String>) -> AppError {
    AppError::new("download", detail)
}

fn check_request(url: &str, pack_id: &str, file_name: &str) -> Result<url::Url, AppError> {
    let parsed = url::Url::parse(url).map_err(|e| refuse(format!("Invalid URL: {e}")))?;
    if parsed.scheme() != "https" || parsed.host_str() != Some(CATALOG_HOST) {
        return Err(refuse("Only the sound catalog can be downloaded from."));
    }
    if !is_safe_segment(pack_id) || !is_safe_segment(file_name) {
        return Err(refuse("Invalid pack or file name."));
    }
    if !file_name.to_lowercase().ends_with(".wav") {
        return Err(refuse("Only .wav files are downloaded."));
    }
    Ok(parsed)
}

pub async fn download_asset(
    packs_dir: &Path,
    url: String,
    pack_id: String,
    file_name: String,
) -> Result<String, AppError> {
    let parsed = check_request(&url, &pack_id, &file_name)?;
    let cached = packs_dir.join(&pack_id).join(&file_name);

    // Applying a pack asks for every one of its files; without this an apply
    // would re-download the whole pack each time. Published files are never
    // changed in place, so a copy that is a real .wav is always current.
    if sound_file::check(&cached).is_ok() {
        return Ok(cached.to_string_lossy().to_string());
    }

    let get = async {
        let response = reqwest::Client::builder()
            .timeout(TIMEOUT)
            .build()?
            .get(parsed)
            .send()
            .await?
            .error_for_status()?;
        response.bytes().await
    };
    let bytes = get
        .await
        .map_err(|e: reqwest::Error| refuse(format!("{file_name}: {}", e.without_url())))?;

    sound_file::check_bytes(&file_name, &bytes).map_err(|_| {
        refuse(format!("{file_name}: the server did not send a sound"))
    })?;
    sound_file::save(&cached, &bytes)?;
    Ok(cached.to_string_lossy().to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_plain_wav_names_from_the_catalog_are_accepted() {
        let url = format!("https://{CATALOG_HOST}/packs/xp/a.wav");
        assert!(check_request(&url, "xp", "Windows XP Ding.wav").is_ok());

        let http = url.replace("https", "http");
        let other = "https://pub-other.r2.dev/packs/xp/a.wav";
        for bad in [http.as_str(), other, "not a url"] {
            assert!(check_request(bad, "xp", "a.wav").is_err(), "{bad}");
        }
        for (pack, file) in [
            ("..", "a.wav"),
            ("C:", "a.wav"),
            ("xp", r"..\a.wav"),
            ("xp", "a.exe"),
            ("xp", "a.exe:b.wav"),
            ("", "a.wav"),
        ] {
            assert!(check_request(&url, pack, file).is_err(), "{pack} {file}");
        }
    }
}
