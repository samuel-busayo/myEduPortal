use base64::Engine as _;
use serde::Serialize;
#[cfg(not(mobile))]
use std::collections::HashSet;
#[cfg(target_os = "windows")]
use std::io::{Read, Write};
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
#[cfg(not(mobile))]
use std::sync::{Arc, Mutex, OnceLock};
use tauri::{AppHandle, Emitter, Manager};
#[cfg(not(mobile))]
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    WebviewUrl, WebviewWindowBuilder, WindowEvent,
};
#[cfg(not(mobile))]
use tokio::sync::Notify;

static EXAM_KIOSK_ACTIVE: AtomicBool = AtomicBool::new(false);
static SESSION_SIGNED_IN: AtomicBool = AtomicBool::new(false);
#[cfg_attr(not(target_os = "windows"), allow(dead_code))]
static UPDATE_PAUSE_REQUESTED: AtomicBool = AtomicBool::new(false);
#[cfg_attr(not(target_os = "windows"), allow(dead_code))]
static UPDATE_CANCEL_REQUESTED: AtomicBool = AtomicBool::new(false);
#[cfg_attr(not(target_os = "windows"), allow(dead_code))]
static UPDATE_ACTIVE: AtomicBool = AtomicBool::new(false);
#[cfg(not(mobile))]
static ALLOW_EXIT: AtomicBool = AtomicBool::new(false);
#[cfg(not(mobile))]
static TRAY_NOTICE_SENT: AtomicBool = AtomicBool::new(false);

#[cfg(not(mobile))]
#[derive(Clone, Default)]
struct BgNotifSession {
    user_id: String,
    token: String,
    notifications_url: String,
    seeded: bool,
    seen_ids: HashSet<String>,
}

#[cfg(not(mobile))]
static BG_NOTIF_STATE: OnceLock<Mutex<Option<BgNotifSession>>> = OnceLock::new();
#[cfg(not(mobile))]
static BG_POLL_WAKE: OnceLock<Arc<Notify>> = OnceLock::new();

#[cfg(not(mobile))]
fn bg_notif_state() -> &'static Mutex<Option<BgNotifSession>> {
    BG_NOTIF_STATE.get_or_init(|| Mutex::new(None))
}

#[cfg(not(mobile))]
fn bg_poll_wake() -> &'static Arc<Notify> {
    BG_POLL_WAKE.get_or_init(|| Arc::new(Notify::new()))
}

#[cfg_attr(not(target_os = "windows"), allow(dead_code))]
#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
struct UpdateProgressPayload {
    stage: String,
    downloaded_bytes: u64,
    total_bytes: u64,
    percent: u8,
    speed_bytes_per_sec: u64,
    eta_seconds: u64,
    message: String,
}

#[cfg_attr(not(target_os = "windows"), allow(dead_code))]
fn emit_update_progress(
    app: &AppHandle,
    stage: &str,
    downloaded_bytes: u64,
    total_bytes: u64,
    percent: u8,
    speed_bytes_per_sec: u64,
    eta_seconds: u64,
    message: impl Into<String>,
) {
    let payload = UpdateProgressPayload {
        stage: stage.to_string(),
        downloaded_bytes,
        total_bytes,
        percent: percent.min(100),
        speed_bytes_per_sec,
        eta_seconds,
        message: message.into(),
    };
    let _ = app.emit("uniport://update-progress", payload);
}

#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! SchMgt UniPort Engine ready.", name)
}

#[tauri::command]
fn set_exam_active(active: bool) -> Result<(), String> {
    EXAM_KIOSK_ACTIVE.store(active, Ordering::SeqCst);
    Ok(())
}

fn sanitize_filename(raw: &str) -> String {
    let base = raw
        .trim()
        .replace(['\\', '/', ':', '*', '?', '"', '<', '>', '|'], "_");
    if base.is_empty() {
        "document.pdf".to_string()
    } else {
        base
    }
}

fn resolve_downloads_dir(app: &AppHandle) -> Result<PathBuf, String> {
    if let Ok(downloads) = app.path().download_dir() {
        let dir = downloads.join("SchMgt UniPort");
        std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
        return Ok(dir);
    }
    if let Ok(home) = std::env::var("USERPROFILE").or_else(|_| std::env::var("HOME")) {
        let dir = PathBuf::from(home).join("Downloads").join("SchMgt UniPort");
        std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
        return Ok(dir);
    }
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir)
}

#[tauri::command]
async fn save_download_file(
    app: AppHandle,
    filename: String,
    base64_data: String,
) -> Result<String, String> {
    let raw_b64 = if let Some(idx) = base64_data.find(',') {
        &base64_data[idx + 1..]
    } else {
        base64_data.as_str()
    };
    let bytes = base64::engine::general_purpose::STANDARD
        .decode(raw_b64.trim())
        .map_err(|e| format!("Failed to decode file payload: {}", e))?;

    let dir = resolve_downloads_dir(&app)?;
    let safe_name = sanitize_filename(&filename);
    let mut target = dir.join(&safe_name);

    if target.exists() {
        let stem = target
            .file_stem()
            .and_then(|s| s.to_str())
            .unwrap_or("file")
            .to_string();
        let ext = target
            .extension()
            .and_then(|s| s.to_str())
            .unwrap_or("")
            .to_string();
        let ts = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_secs())
            .unwrap_or(0);
        let alt_name = if ext.is_empty() {
            format!("{}_{}", stem, ts)
        } else {
            format!("{}_{}.{}", stem, ts, ext)
        };
        target = dir.join(alt_name);
    }

    std::fs::write(&target, &bytes).map_err(|e| format!("Failed to write file: {}", e))?;
    Ok(target.to_string_lossy().to_string())
}

#[tauri::command]
async fn open_in_app_browser(
    #[allow(unused_variables)] app: AppHandle,
    url: String,
    #[allow(unused_variables)] title: Option<String>,
) -> Result<(), String> {
    let parsed: tauri::Url = url
        .trim()
        .parse()
        .map_err(|_| "Invalid URL provided for in-app portal browser".to_string())?;
    let scheme = parsed.scheme();
    if scheme != "http" && scheme != "https" {
        return Err("Only HTTP and HTTPS portal URLs are permitted".to_string());
    }

    #[cfg(not(mobile))]
    {
        let window_title = title
            .filter(|s| !s.trim().is_empty())
            .unwrap_or_else(|| "SchMgt UniPort Web Portal".to_string());

        if let Some(existing) = app.get_webview_window("uniport-browser") {
            let _ = existing.set_title(&window_title);
            let _ = existing.navigate(parsed);
            let _ = existing.show();
            let _ = existing.set_focus();
            return Ok(());
        }

        WebviewWindowBuilder::new(&app, "uniport-browser", WebviewUrl::External(parsed))
            .title(&window_title)
            .inner_size(1200.0, 780.0)
            .min_inner_size(860.0, 600.0)
            .center()
            .build()
            .map_err(|e| format!("Failed to open portal browser window: {}", e))?;

        return Ok(());
    }

    #[cfg(mobile)]
    {
        Err("Use native Android Chrome Custom Tab bridge on mobile".to_string())
    }
}

fn parse_content_range_total(value: &str) -> Option<u64> {
    let total_part = value.rsplit('/').next()?.trim();
    if total_part == "*" || total_part.is_empty() {
        return None;
    }
    total_part.parse::<u64>().ok()
}

#[cfg(target_os = "windows")]
enum DownloadOutcome {
    Completed(u64, u64),
    Paused,
    Cancelled,
}

#[cfg(target_os = "windows")]
async fn download_installer_resilient(
    app: &AppHandle,
    url: &str,
    installer_path: &std::path::Path,
    expected_hash_norm: Option<&str>,
) -> Result<DownloadOutcome, String> {
    use sha2::{Digest, Sha256};
    use std::io::{BufReader, Seek, SeekFrom};
    use std::os::windows::process::CommandExt;
    use std::process::Command;

    const CREATE_NO_WINDOW: u32 = 0x08000000;
    const MAX_ATTEMPTS: usize = 8;

    let marker_path = installer_path.with_extension("url");
    let same_url = std::fs::read_to_string(&marker_path)
        .map(|s| s.trim() == url)
        .unwrap_or(false);

    let mut file = if same_url && installer_path.exists() {
        std::fs::OpenOptions::new()
            .create(true)
            .write(true)
            .read(true)
            .open(installer_path)
            .map_err(|e| format!("Unable to open partial installer file: {}", e))?
    } else {
        let _ = std::fs::write(&marker_path, url);
        std::fs::OpenOptions::new()
            .create(true)
            .write(true)
            .truncate(true)
            .read(true)
            .open(installer_path)
            .map_err(|e| format!("Unable to create temporary installer file: {}", e))?
    };

    let mut downloaded: u64 = file.metadata().map(|m| m.len()).unwrap_or(0);
    let mut total_bytes: u64 = 0;
    let mut ema_bps: f64 = 0.0;

    for attempt in 1..=MAX_ATTEMPTS {
        if UPDATE_CANCEL_REQUESTED.load(Ordering::SeqCst) {
            drop(file);
            let _ = std::fs::remove_file(installer_path);
            let _ = std::fs::remove_file(&marker_path);
            emit_update_progress(app, "cancelled", 0, 0, 0, 0, 0, "Download cancelled.");
            return Ok(DownloadOutcome::Cancelled);
        }
        if UPDATE_PAUSE_REQUESTED.load(Ordering::SeqCst) {
            let _ = file.flush();
            let pct = if total_bytes > 0 {
                ((downloaded.saturating_mul(100) / total_bytes).min(99)) as u8
            } else {
                0
            };
            emit_update_progress(
                app,
                "paused",
                downloaded,
                total_bytes,
                pct,
                0,
                0,
                "Download paused.",
            );
            return Ok(DownloadOutcome::Paused);
        }

        let force_http1 = attempt <= 6;
        let mut client_builder = reqwest::Client::builder()
            .user_agent(concat!("SchMgt-UniPort-Updater/", env!("CARGO_PKG_VERSION")))
            .connect_timeout(std::time::Duration::from_secs(20))
            .read_timeout(std::time::Duration::from_secs(30));
        if force_http1 {
            client_builder = client_builder.http1_only();
        }
        let client = client_builder
            .build()
            .map_err(|e| format!("HTTP client error: {}", e))?;

        let mut req = client.get(url).header("Accept-Encoding", "identity");
        if downloaded > 0 {
            req = req.header("Range", format!("bytes={}-", downloaded));
        }

        let attempt_res: Result<Option<DownloadOutcome>, String> = async {
            let mut response = req
                .send()
                .await
                .map_err(|e| format!("Failed to reach update server: {}", e))?;

            let status = response.status();
            if status == reqwest::StatusCode::RANGE_NOT_SATISFIABLE
                && total_bytes > 0
                && downloaded >= total_bytes
            {
                return Ok(None);
            }
            if !status.is_success() {
                return Err(format!("Update server returned HTTP {}", status));
            }

            if status == reqwest::StatusCode::PARTIAL_CONTENT {
                if let Some(cr) = response
                    .headers()
                    .get(reqwest::header::CONTENT_RANGE)
                    .and_then(|v| v.to_str().ok())
                {
                    if let Some(parsed_total) = parse_content_range_total(cr) {
                        total_bytes = parsed_total;
                    }
                } else if total_bytes == 0 {
                    if let Some(cl) = response.content_length() {
                        total_bytes = downloaded.saturating_add(cl);
                    }
                }
                file.seek(SeekFrom::Start(downloaded))
                    .map_err(|e| format!("Seek error: {}", e))?;
            } else {
                downloaded = 0;
                total_bytes = response.content_length().unwrap_or(0);
                file.set_len(0)
                    .map_err(|e| format!("Failed to reset partial installer: {}", e))?;
                file.seek(SeekFrom::Start(0))
                    .map_err(|e| format!("Seek error: {}", e))?;
            }

            let mut last_percent: u8 = if total_bytes > 0 {
                ((downloaded.saturating_mul(100) / total_bytes).min(99)) as u8
            } else {
                0
            };
            let mut last_emit = std::time::Instant::now();
            let mut speed_anchor = std::time::Instant::now();
            let mut speed_anchor_bytes = downloaded;
            let status_msg = if attempt > 1 || downloaded > 0 {
                "Downloading SchMgt UniPort installer...".to_string()
            } else {
                "Downloading SchMgt UniPort installer...".to_string()
            };
            emit_update_progress(
                app,
                "downloading",
                downloaded,
                total_bytes,
                last_percent,
                0,
                0,
                &status_msg,
            );

            while let Some(chunk) = response
                .chunk()
                .await
                .map_err(|e| format!("Download interrupted: {}", e))?
            {
                if UPDATE_CANCEL_REQUESTED.load(Ordering::SeqCst) {
                    return Ok(Some(DownloadOutcome::Cancelled));
                }
                if UPDATE_PAUSE_REQUESTED.load(Ordering::SeqCst) {
                    file.flush().map_err(|e| e.to_string())?;
                    let pct = if total_bytes > 0 {
                        ((downloaded.saturating_mul(100) / total_bytes).min(99)) as u8
                    } else {
                        last_percent
                    };
                    emit_update_progress(
                        app,
                        "paused",
                        downloaded,
                        total_bytes,
                        pct,
                        0,
                        0,
                        "Download paused.",
                    );
                    return Ok(Some(DownloadOutcome::Paused));
                }

                file.write_all(&chunk)
                    .map_err(|e| format!("Failed saving installer bytes: {}", e))?;
                downloaded += chunk.len() as u64;

                let window_secs = speed_anchor.elapsed().as_secs_f64();
                if window_secs >= 0.35 {
                    let delta = downloaded.saturating_sub(speed_anchor_bytes) as f64;
                    let instant = delta / window_secs;
                    ema_bps = if ema_bps <= 0.0 {
                        instant
                    } else {
                        ema_bps * 0.65 + instant * 0.35
                    };
                    speed_anchor = std::time::Instant::now();
                    speed_anchor_bytes = downloaded;
                }

                let pct = if total_bytes > 0 {
                    ((downloaded.saturating_mul(100) / total_bytes).min(98)) as u8
                } else {
                    (downloaded / 262_144).min(95) as u8
                };

                if pct > last_percent || last_emit.elapsed() >= std::time::Duration::from_millis(160) {
                    last_percent = pct;
                    last_emit = std::time::Instant::now();
                    let bps = ema_bps.max(0.0) as u64;
                    let eta = if total_bytes > downloaded && bps > 0 {
                        ((total_bytes - downloaded) / bps).max(1)
                    } else {
                        0
                    };
                    emit_update_progress(
                        app,
                        "downloading",
                        downloaded,
                        total_bytes,
                        pct,
                        bps,
                        eta,
                        &status_msg,
                    );
                }
            }

            file.flush().map_err(|e| e.to_string())?;
            if total_bytes > 0 && downloaded < total_bytes {
                return Err(format!(
                    "Incomplete download ({} / {} bytes received)",
                    downloaded, total_bytes
                ));
            }
            Ok(None)
        }
        .await;

        match attempt_res {
            Ok(Some(DownloadOutcome::Cancelled)) => {
                drop(file);
                let _ = std::fs::remove_file(installer_path);
                let _ = std::fs::remove_file(&marker_path);
                emit_update_progress(app, "cancelled", 0, 0, 0, 0, 0, "Download cancelled.");
                return Ok(DownloadOutcome::Cancelled);
            }
            Ok(Some(DownloadOutcome::Paused)) => {
                drop(file);
                return Ok(DownloadOutcome::Paused);
            }
            Ok(None) | Ok(Some(DownloadOutcome::Completed(_, _))) => break,
            Err(err) => {
                if UPDATE_CANCEL_REQUESTED.load(Ordering::SeqCst) {
                    drop(file);
                    let _ = std::fs::remove_file(installer_path);
                    let _ = std::fs::remove_file(&marker_path);
                    emit_update_progress(app, "cancelled", 0, 0, 0, 0, 0, "Download cancelled.");
                    return Ok(DownloadOutcome::Cancelled);
                }
                if UPDATE_PAUSE_REQUESTED.load(Ordering::SeqCst) {
                    drop(file);
                    let pct = if total_bytes > 0 {
                        ((downloaded.saturating_mul(100) / total_bytes).min(99)) as u8
                    } else {
                        0
                    };
                    emit_update_progress(app, "paused", downloaded, total_bytes, pct, 0, 0, "Download paused.");
                    return Ok(DownloadOutcome::Paused);
                }
                if attempt == MAX_ATTEMPTS {
                    drop(file);
                    emit_update_progress(
                        app,
                        "downloading",
                        downloaded,
                        total_bytes,
                        if total_bytes > 0 { ((downloaded.saturating_mul(100) / total_bytes).min(95)) as u8 } else { 10 },
                        0,
                        0,
                        "Retrying installer download via system transport...",
                    );
                    let curl_path = std::env::var("SystemRoot")
                        .ok()
                        .map(|r| PathBuf::from(r).join("System32").join("curl.exe"))
                        .filter(|p| p.exists())
                        .unwrap_or_else(|| PathBuf::from("curl.exe"));

                    let curl_ok = Command::new(curl_path)
                        .creation_flags(CREATE_NO_WINDOW)
                        .args([
                            "-L",
                            "-C",
                            "-",
                            "--retry",
                            "3",
                            "--retry-delay",
                            "2",
                            "--connect-timeout",
                            "20",
                            "--max-time",
                            "300",
                            "-f",
                            "-s",
                            "-S",
                            "-o",
                            installer_path
                                .to_str()
                                .ok_or("Invalid temporary installer path")?,
                            url,
                        ])
                        .status()
                        .map(|s| s.success())
                        .unwrap_or(false);

                    if !curl_ok {
                        let _ = std::fs::remove_file(installer_path);
                        let _ = std::fs::remove_file(&marker_path);
                        return Err(err);
                    }
                    downloaded = std::fs::metadata(installer_path).map(|m| m.len()).unwrap_or(0);
                    break;
                }
                let delay_ms = (attempt as u64 * 1200).min(4800);
                tokio::time::sleep(std::time::Duration::from_millis(delay_ms)).await;
            }
        }
    }

    let reported = if total_bytes > 0 { total_bytes } else { downloaded };
    emit_update_progress(
        app,
        "verifying",
        downloaded,
        reported,
        99,
        0,
        0,
        "Verifying downloaded installer package...",
    );

    if downloaded < 1_000_000 {
        let _ = std::fs::remove_file(installer_path);
        let _ = std::fs::remove_file(&marker_path);
        return Err("Downloaded update package appears incomplete. Please try again.".to_string());
    }

    let verify_file = std::fs::File::open(installer_path)
        .map_err(|e| format!("Unable to verify downloaded installer: {}", e))?;
    let mut reader = BufReader::new(verify_file);
    let mut magic = [0u8; 2];
    if reader.read_exact(&mut magic).is_err() || magic != *b"MZ" {
        let _ = std::fs::remove_file(installer_path);
        let _ = std::fs::remove_file(&marker_path);
        return Err("Downloaded file is not a valid Windows installer.".to_string());
    }

    let mut hasher = Sha256::new();
    hasher.update(&magic);
    let mut buf = [0u8; 65_536];
    loop {
        let n = reader
            .read(&mut buf)
            .map_err(|e| format!("Unable to checksum installer: {}", e))?;
        if n == 0 {
            break;
        }
        hasher.update(&buf[..n]);
    }

    if let Some(expected) = expected_hash_norm {
        let actual = format!("{:x}", hasher.finalize());
        if actual != expected {
            let _ = std::fs::remove_file(installer_path);
            let _ = std::fs::remove_file(&marker_path);
            return Err(format!(
                "Security check failed: installer SHA-256 mismatch (expected {}..., got {}...).",
                &expected[..12],
                &actual[..12]
            ));
        }
    }

    let _ = std::fs::remove_file(&marker_path);
    Ok(DownloadOutcome::Completed(downloaded, reported))
}

#[tauri::command]
fn pause_update_download() -> Result<(), String> {
    UPDATE_PAUSE_REQUESTED.store(true, Ordering::SeqCst);
    Ok(())
}

#[tauri::command]
fn cancel_update_download(app: AppHandle) -> Result<(), String> {
    UPDATE_CANCEL_REQUESTED.store(true, Ordering::SeqCst);
    #[cfg(target_os = "windows")]
    if !UPDATE_ACTIVE.load(Ordering::SeqCst) {
        let temp_dir = std::env::temp_dir();
        let partial = temp_dir.join("schmgt-uniport-update-partial.exe");
        let _ = std::fs::remove_file(&partial);
        let _ = std::fs::remove_file(partial.with_extension("url"));
        emit_update_progress(&app, "cancelled", 0, 0, 0, 0, 0, "Download cancelled.");
    }
    let _ = app;
    Ok(())
}

#[tauri::command]
async fn get_remote_file_size(url: String) -> Result<u64, String> {
    let client = reqwest::Client::builder()
        .http1_only()
        .connect_timeout(std::time::Duration::from_secs(10))
        .timeout(std::time::Duration::from_secs(12))
        .build()
        .map_err(|e| e.to_string())?;
    if let Ok(resp) = client.head(&url).header("Accept-Encoding", "identity").send().await {
        if let Some(len) = resp.content_length() {
            if len > 0 {
                return Ok(len);
            }
        }
    }
    if let Ok(resp) = client
        .get(&url)
        .header("Accept-Encoding", "identity")
        .header("Range", "bytes=0-0")
        .send()
        .await
    {
        if let Some(cr) = resp
            .headers()
            .get(reqwest::header::CONTENT_RANGE)
            .and_then(|v| v.to_str().ok())
        {
            if let Some(parsed) = parse_content_range_total(cr) {
                return Ok(parsed);
            }
        }
        if let Some(len) = resp.content_length() {
            return Ok(len);
        }
    }
    Ok(0)
}

#[tauri::command]
async fn download_and_install_update(
    app: AppHandle,
    url: String,
    expected_sha256: Option<String>,
) -> Result<String, String> {
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        use std::process::Command;

        if UPDATE_ACTIVE
            .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
            .is_err()
        {
            return Err("An update download is already in progress.".to_string());
        }

        struct ActiveReset;
        impl Drop for ActiveReset {
            fn drop(&mut self) {
                UPDATE_ACTIVE.store(false, Ordering::SeqCst);
            }
        }
        let _active_guard = ActiveReset;

        UPDATE_PAUSE_REQUESTED.store(false, Ordering::SeqCst);
        UPDATE_CANCEL_REQUESTED.store(false, Ordering::SeqCst);

        const CREATE_NO_WINDOW: u32 = 0x08000000;
        let expected_hash_norm = expected_sha256
            .as_deref()
            .map(|s| s.trim().to_ascii_lowercase())
            .filter(|s| s.len() == 64 && s.bytes().all(|b| b.is_ascii_hexdigit()));

        emit_update_progress(
            &app,
            "downloading",
            0,
            0,
            0,
            0,
            0,
            "Connecting to SchMgt UniPort release server...",
        );

        let temp_dir = std::env::temp_dir();
        let partial_path = temp_dir.join("schmgt-uniport-update-partial.exe");

        let (downloaded_bytes, reported_total) = match download_installer_resilient(
            &app,
            &url,
            &partial_path,
            expected_hash_norm.as_deref(),
        )
        .await?
        {
            DownloadOutcome::Paused => return Ok("paused".to_string()),
            DownloadOutcome::Cancelled => return Ok("cancelled".to_string()),
            DownloadOutcome::Completed(d, t) => (d, t),
        };

        let installer_path = temp_dir.join("schmgt-uniport-update-setup.exe");
        let _ = std::fs::remove_file(&installer_path);
        std::fs::rename(&partial_path, &installer_path)
            .map_err(|e| format!("Failed finalizing installer path: {}", e))?;

        let current_exe = std::env::current_exe().map_err(|e| e.to_string())?;
        let pid = std::process::id();
        let ps_escape = |s: &str| s.replace('\'', "''");
        let installer_escaped = ps_escape(&installer_path.to_string_lossy());
        let exe_escaped = ps_escape(&current_exe.to_string_lossy());

        let ps_path = temp_dir.join("schmgt-uniport-updater.ps1");
        let ps_content = format!(
            "$ErrorActionPreference = 'SilentlyContinue'\r\n\
            $installer = '{installer}'\r\n\
            $targetExe = '{exe}'\r\n\
            Wait-Process -Id {pid} -Timeout 25 -ErrorAction SilentlyContinue\r\n\
            Start-Sleep -Milliseconds 500\r\n\
            if (Test-Path -LiteralPath $installer) {{\r\n\
                try {{\r\n\
                    $proc = Start-Process -FilePath $installer -ArgumentList '/S' -WindowStyle Hidden -Wait -PassThru\r\n\
                    if ($null -eq $proc -or $proc.ExitCode -ne 0) {{\r\n\
                        Start-Process -FilePath $installer -Wait\r\n\
                    }}\r\n\
                }} catch {{\r\n\
                    Start-Process -FilePath $installer -Wait\r\n\
                }}\r\n\
            }}\r\n\
            if (Test-Path -LiteralPath $targetExe) {{\r\n\
                Start-Process -FilePath $targetExe\r\n\
            }}\r\n\
            Remove-Item -LiteralPath $installer -Force -ErrorAction SilentlyContinue\r\n\
            Remove-Item -LiteralPath $PSCommandPath -Force -ErrorAction SilentlyContinue\r\n",
            installer = installer_escaped,
            exe = exe_escaped,
            pid = pid
        );
        std::fs::write(&ps_path, ps_content).map_err(|e| e.to_string())?;

        let powershell_bin = std::env::var("SystemRoot")
            .ok()
            .map(|root| {
                PathBuf::from(root)
                    .join("System32")
                    .join("WindowsPowerShell")
                    .join("v1.0")
                    .join("powershell.exe")
            })
            .filter(|p| p.exists())
            .unwrap_or_else(|| PathBuf::from("powershell.exe"));

        emit_update_progress(
            &app,
            "installing",
            downloaded_bytes,
            reported_total,
            100,
            0,
            0,
            "Installing update & restarting SchMgt UniPort...",
        );

        Command::new(powershell_bin)
            .creation_flags(CREATE_NO_WINDOW)
            .args([
                "-NoProfile",
                "-NonInteractive",
                "-WindowStyle",
                "Hidden",
                "-ExecutionPolicy",
                "Bypass",
                "-File",
                ps_path.to_str().ok_or("Invalid updater script path")?,
            ])
            .spawn()
            .map_err(|e| format!("Unable to start background installer: {}", e))?;

        let app_handle = app.clone();
        std::thread::spawn(move || {
            std::thread::sleep(std::time::Duration::from_millis(850));
            ALLOW_EXIT.store(true, Ordering::SeqCst);
            app_handle.exit(0);
        });

        Ok("installed".to_string())
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = (app, url, expected_sha256);
        Err("In-app Windows silent installer runs on Windows desktop; mobile updates via APK service.".to_string())
    }
}

fn dispatch_windows_toast(title: &str, body: &str) {
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        use std::process::Command;

        const CREATE_NO_WINDOW: u32 = 0x08000000;

        let safe_title = title
            .replace('&', "&amp;")
            .replace('<', "&lt;")
            .replace('>', "&gt;")
            .replace('"', "&quot;")
            .replace('\'', "&#39;");
        let safe_body = body
            .replace('&', "&amp;")
            .replace('<', "&lt;")
            .replace('>', "&gt;")
            .replace('"', "&quot;")
            .replace('\'', "&#39;");

        let ps_script = format!(
            "[Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime] > $null; \
             [Windows.Data.Xml.Dom.XmlDocument, Windows.Data.Xml.Dom.XmlDocument, ContentType = WindowsRuntime] > $null; \
             $xml = New-Object Windows.Data.Xml.Dom.XmlDocument; \
             $xml.LoadXml('<toast><visual><binding template=\"ToastGeneric\"><text>{}</text><text>{}</text></binding></visual><audio src=\"ms-winsoundevent:Notification.Default\" /></toast>'); \
             $toast = [Windows.UI.Notifications.ToastNotification]::new($xml); \
             try {{ \
                 [Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier('SchMgt UniPort').Show($toast); \
             }} catch {{ \
                 [Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier('{{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}}\\WindowsPowerShell\\v1.0\\powershell.exe').Show($toast); \
             }}",
            safe_title, safe_body
        );

        let _ = Command::new("powershell")
            .creation_flags(CREATE_NO_WINDOW)
            .args([
                "-NoProfile",
                "-NonInteractive",
                "-WindowStyle",
                "Hidden",
                "-Command",
                &ps_script,
            ])
            .spawn();
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = (title, body);
    }
}

#[tauri::command]
async fn send_system_notification(
    title: String,
    body: String,
    only_if_fallback: Option<bool>,
) -> Result<(), String> {
    if only_if_fallback.unwrap_or(false) {
        return Ok(());
    }

    dispatch_windows_toast(&title, &body);
    Ok(())
}

#[tauri::command]
fn set_notification_session(
    #[allow(unused_variables)] user_id: String,
    #[allow(unused_variables)] token: String,
    #[allow(unused_variables)] notifications_url: String,
    #[allow(unused_variables)] seen_ids: Option<Vec<String>>,
) -> Result<(), String> {
    SESSION_SIGNED_IN.store(true, Ordering::SeqCst);
    #[cfg(not(mobile))]
    {
        if let Ok(mut guard) = bg_notif_state().lock() {
            let mut next = match guard.take() {
                Some(prev) if prev.user_id == user_id => prev,
                _ => BgNotifSession::default(),
            };
            next.user_id = user_id;
            next.token = token;
            next.notifications_url = notifications_url;
            if let Some(ids) = seen_ids {
                for id in ids {
                    if !id.is_empty() {
                        next.seen_ids.insert(id);
                    }
                }
                if !next.seen_ids.is_empty() {
                    next.seeded = true;
                }
            }
            *guard = Some(next);
        }
        bg_poll_wake().notify_one();
    }
    Ok(())
}

#[tauri::command]
fn mark_notification_ids_seen(#[allow(unused_variables)] ids: Vec<String>) -> Result<(), String> {
    #[cfg(not(mobile))]
    {
        if let Ok(mut guard) = bg_notif_state().lock() {
            if let Some(ref mut cfg) = *guard {
                for id in ids {
                    if !id.is_empty() {
                        cfg.seen_ids.insert(id);
                    }
                }
                cfg.seeded = true;
                if cfg.seen_ids.len() > 800 {
                    cfg.seen_ids = cfg.seen_ids.iter().take(500).cloned().collect();
                }
            }
        }
    }
    Ok(())
}

#[tauri::command]
fn clear_notification_session() -> Result<(), String> {
    SESSION_SIGNED_IN.store(false, Ordering::SeqCst);
    #[cfg(not(mobile))]
    {
        if let Ok(mut guard) = bg_notif_state().lock() {
            *guard = None;
        }
    }
    Ok(())
}

#[cfg(not(mobile))]
fn restore_main_window(app: &AppHandle, open_notifications: bool) {
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.unminimize();
        let _ = win.show();
        let _ = win.set_focus();
    }
    if open_notifications {
        let _ = app.emit("uniport://open-notifications", ());
    }
}

#[cfg(not(mobile))]
async fn poll_notifications_once(app: &AppHandle, force_when_visible: bool) {
    if EXAM_KIOSK_ACTIVE.load(Ordering::Relaxed) || !SESSION_SIGNED_IN.load(Ordering::Relaxed) {
        return;
    }

    if !force_when_visible {
        if let Some(win) = app.get_webview_window("main") {
            let visible = win.is_visible().unwrap_or(true);
            let minimized = win.is_minimized().unwrap_or(false);
            let focused = win.is_focused().unwrap_or(true);
            if visible && !minimized && focused {
                // Foreground WebView poller already handles visible/focused intervals cleanly
                return;
            }
        }
    }

    let snapshot = bg_notif_state().lock().ok().and_then(|g| g.clone());
    let Some(cfg) = snapshot else {
        return;
    };
    if cfg.token.trim().is_empty() || cfg.notifications_url.trim().is_empty() {
        return;
    }

    let client = match reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(15))
        .user_agent(concat!("SchMgt-UniPort/", env!("CARGO_PKG_VERSION")))
        .build()
    {
        Ok(c) => c,
        Err(_) => return,
    };

    let resp = match client
        .get(&cfg.notifications_url)
        .bearer_auth(&cfg.token)
        .header("Accept", "application/json")
        .send()
        .await
    {
        Ok(r) => r,
        Err(_) => return,
    };

    let status_code = resp.status().as_u16();
    let body_text = match resp.text().await {
        Ok(t) => t,
        Err(_) => return,
    };

    if status_code == 401 || status_code == 403 {
        if let Ok(err_json) = serde_json::from_str::<serde_json::Value>(&body_text) {
            let err_code = err_json
                .get("code")
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .trim()
                .to_uppercase();
            if err_code == "ACCOUNT_TERMINATED"
                || err_code == "ACCOUNT_SUSPENDED"
                || err_code == "SESSION_REVOKED"
            {
                SESSION_SIGNED_IN.store(false, Ordering::Relaxed);
                if let Ok(mut guard) = bg_notif_state().lock() {
                    *guard = None;
                }
                let err_msg = err_json
                    .get("error")
                    .or_else(|| err_json.get("message"))
                    .and_then(|v| v.as_str())
                    .unwrap_or("Your school portal session has been revoked.")
                    .to_string();
                let _ = app.emit(
                    "uniport://account-revoked",
                    serde_json::json!({
                        "code": err_code,
                        "message": err_msg,
                    }),
                );
                dispatch_windows_toast("SchMgt UniPort · Access Revoked", &err_msg);
            }
        }
        return;
    }

    if !(200..300).contains(&status_code) {
        return;
    }

    let json_val: serde_json::Value = match serde_json::from_str(&body_text) {
        Ok(v) => v,
        Err(_) => return,
    };

    let Some(items) = json_val.get("notifications").and_then(|v| v.as_array()) else {
        return;
    };

    let mut all_ids: Vec<String> = Vec::new();
    let mut unseen: Vec<(String, String, String)> = Vec::new();

    for item in items {
        let id = item
            .get("id")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .trim()
            .to_string();
        if id.is_empty() {
            continue;
        }
        all_ids.push(id.clone());
        let is_read = item.get("isRead").and_then(|v| v.as_bool()).unwrap_or(false);
        if !is_read && !cfg.seen_ids.contains(&id) {
            let title = item
                .get("title")
                .and_then(|v| v.as_str())
                .unwrap_or("SchMgt UniPort")
                .to_string();
            let body = item
                .get("body")
                .and_then(|v| v.as_str())
                .unwrap_or("You have a new portal notification.")
                .to_string();
            unseen.push((id, title, body));
        }
    }

    if !cfg.seeded {
        if let Ok(mut guard) = bg_notif_state().lock() {
            if let Some(ref mut inner) = *guard {
                if inner.user_id == cfg.user_id {
                    for id in all_ids {
                        inner.seen_ids.insert(id);
                    }
                    inner.seeded = true;
                }
            }
        }
        return;
    }

    if !unseen.is_empty() {
        for (_, title, body) in unseen.iter().take(2) {
            dispatch_windows_toast(title, body);
        }
        if unseen.len() > 2 {
            let rem = unseen.len() - 2;
            dispatch_windows_toast(
                "SchMgt UniPort",
                &format!(
                    "You have {} more new notification{}. Open UniPort to view.",
                    rem,
                    if rem == 1 { "" } else { "s" }
                ),
            );
        }

        if let Ok(mut guard) = bg_notif_state().lock() {
            if let Some(ref mut inner) = *guard {
                if inner.user_id == cfg.user_id {
                    for (id, _, _) in &unseen {
                        inner.seen_ids.insert(id.clone());
                    }
                }
            }
        }

        let _ = app.emit("uniport://notifications-refresh", ());
    }
}

#[cfg(not(mobile))]
fn spawn_desktop_notification_poller(app: AppHandle) {
    let wake = bg_poll_wake().clone();
    tauri::async_runtime::spawn(async move {
        loop {
            tokio::select! {
                _ = tokio::time::sleep(std::time::Duration::from_secs(45)) => {
                    poll_notifications_once(&app, false).await;
                }
                _ = wake.notified() => {
                    // Explicit manual check or session update; still avoid duplicate toast if window focused
                    poll_notifications_once(&app, false).await;
                }
            }
        }
    });
}

// ── Conditional Windows-Key Hook (active ONLY while inside an active CBT exam) ──
#[cfg(target_os = "windows")]
mod win_hook {
    use super::EXAM_KIOSK_ACTIVE;
    use std::sync::atomic::{AtomicPtr, Ordering};
    use std::thread;

    type HINSTANCE = isize;
    type HHOOK = isize;
    type WPARAM = usize;
    type LPARAM = isize;
    type LRESULT = isize;
    type DWORD = u32;

    const WH_KEYBOARD_LL: i32 = 13;
    const WM_KEYDOWN: u32 = 0x0100;
    const WM_SYSKEYDOWN: u32 = 0x0104;
    const VK_LWIN: DWORD = 0x5B;
    const VK_RWIN: DWORD = 0x5C;

    #[repr(C)]
    struct KBDLLHOOKSTRUCT {
        vk_code: DWORD,
        scan_code: DWORD,
        flags: DWORD,
        time: DWORD,
        dw_extra_info: usize,
    }

    #[link(name = "user32")]
    extern "system" {
        fn SetWindowsHookExW(
            id_hook: i32,
            lpfn: HookProc,
            hmod: HINSTANCE,
            dw_thread_id: DWORD,
        ) -> HHOOK;
        fn CallNextHookEx(hhk: HHOOK, n_code: i32, w_param: WPARAM, l_param: LPARAM) -> LRESULT;
        fn UnhookWindowsHookEx(hhk: HHOOK) -> i32;
        fn GetMessageW(
            lp_msg: *mut [u8; 48],
            h_wnd: isize,
            msg_filter_min: u32,
            msg_filter_max: u32,
        ) -> i32;
    }

    type HookProc =
        unsafe extern "system" fn(n_code: i32, w_param: WPARAM, l_param: LPARAM) -> LRESULT;

    static HOOK_HANDLE: AtomicPtr<()> = AtomicPtr::new(std::ptr::null_mut());

    unsafe extern "system" fn keyboard_proc(
        n_code: i32,
        w_param: WPARAM,
        l_param: LPARAM,
    ) -> LRESULT {
        if n_code >= 0 && EXAM_KIOSK_ACTIVE.load(Ordering::Relaxed) {
            let msg = w_param as u32;
            if msg == WM_KEYDOWN || msg == WM_SYSKEYDOWN {
                let kb = &*(l_param as *const KBDLLHOOKSTRUCT);
                if kb.vk_code == VK_LWIN || kb.vk_code == VK_RWIN {
                    return 1;
                }
            }
        }
        let h = HOOK_HANDLE.load(Ordering::SeqCst) as HHOOK;
        CallNextHookEx(h, n_code, w_param, l_param)
    }

    pub fn install() {
        thread::spawn(|| unsafe {
            let hook = SetWindowsHookExW(WH_KEYBOARD_LL, keyboard_proc, 0, 0);
            if hook == 0 {
                return;
            }
            HOOK_HANDLE.store(hook as *mut (), Ordering::SeqCst);
            let mut msg = [0u8; 48];
            while GetMessageW(&mut msg, 0, 0, 0) > 0 {}
            UnhookWindowsHookEx(hook);
        });
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    #[cfg(target_os = "windows")]
    win_hook::install();

    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_sql::Builder::default().build())
        .plugin(tauri_plugin_store::Builder::default().build())
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_process::init())
        .setup(|app| {
            #[cfg(not(mobile))]
            {
                let open_item = MenuItem::with_id(app, "tray_open", "Open SchMgt UniPort", true, None::<&str>)?;
                let check_item = MenuItem::with_id(app, "tray_check", "Check for Notifications Now", true, None::<&str>)?;
                let quit_item = MenuItem::with_id(app, "tray_quit", "Quit SchMgt UniPort", true, None::<&str>)?;
                let menu = Menu::with_items(app, &[&open_item, &check_item, &quit_item])?;

                let mut tray_builder = TrayIconBuilder::with_id("uniport-tray")
                    .tooltip("SchMgt UniPort — Live Notifications Active")
                    .menu(&menu)
                    .show_menu_on_left_click(false)
                    .on_menu_event(|app_handle, event| match event.id().as_ref() {
                        "tray_open" => restore_main_window(app_handle, false),
                        "tray_check" => {
                            let h = app_handle.clone();
                            tauri::async_runtime::spawn(async move {
                                poll_notifications_once(&h, true).await;
                            });
                            let _ = app_handle.emit("uniport://notifications-refresh", ());
                        }
                        "tray_quit" => {
                            ALLOW_EXIT.store(true, Ordering::SeqCst);
                            app_handle.exit(0);
                        }
                        _ => {}
                    })
                    .on_tray_icon_event(|tray, event| {
                        if let TrayIconEvent::Click {
                            button: MouseButton::Left,
                            button_state: MouseButtonState::Up,
                            ..
                        } = event
                        {
                            restore_main_window(tray.app_handle(), false);
                        }
                    });

                if let Some(icon) = app.default_window_icon().cloned() {
                    tray_builder = tray_builder.icon(icon);
                }
                let _ = tray_builder.build(app)?;

                spawn_desktop_notification_poller(app.handle().clone());
            }
            let _ = app;
            Ok(())
        })
        .on_window_event(|window, event| {
            #[cfg(not(mobile))]
            {
                if window.label() == "main" {
                    if let WindowEvent::CloseRequested { api, .. } = event {
                        if !ALLOW_EXIT.load(Ordering::SeqCst)
                            && !EXAM_KIOSK_ACTIVE.load(Ordering::SeqCst)
                            && SESSION_SIGNED_IN.load(Ordering::SeqCst)
                        {
                            api.prevent_close();
                            let _ = window.hide();
                            if !TRAY_NOTICE_SENT.swap(true, Ordering::SeqCst) {
                                dispatch_windows_toast(
                                    "SchMgt UniPort is running in the background",
                                    "You will keep receiving live notifications while connected to the internet. Click the tray icon to reopen or quit.",
                                );
                            }
                        }
                    }
                }
            }
            let _ = (window, event);
        })
        .invoke_handler(tauri::generate_handler![
            greet,
            set_exam_active,
            save_download_file,
            open_in_app_browser,
            download_and_install_update,
            pause_update_download,
            cancel_update_download,
            get_remote_file_size,
            send_system_notification,
            set_notification_session,
            mark_notification_ids_seen,
            clear_notification_session
        ])
        .run(tauri::generate_context!())
        .expect("error while running SchMgt UniPort application");
}

#[cfg(test)]
mod tests {
    use super::parse_content_range_total;

    #[test]
    fn parses_content_range_totals() {
        assert_eq!(parse_content_range_total("bytes 0-1023/6678664"), Some(6678664));
        assert_eq!(parse_content_range_total("bytes */6678664"), Some(6678664));
        assert_eq!(parse_content_range_total("bytes 0-10/*"), None);
        assert_eq!(parse_content_range_total(""), None);
    }
}

