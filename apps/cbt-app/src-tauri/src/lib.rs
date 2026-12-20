#[derive(Clone, serde::Serialize)]
struct UpdateProgressPayload {
    stage: &'static str,
    #[serde(rename = "downloadedBytes")]
    downloaded_bytes: u64,
    #[serde(rename = "totalBytes")]
    total_bytes: u64,
    percent: u8,
    message: String,
}

fn emit_update_progress(
    app: &tauri::AppHandle,
    stage: &'static str,
    downloaded_bytes: u64,
    total_bytes: u64,
    percent: u8,
    message: impl Into<String>,
) {
    use tauri::Emitter;
    let _ = app.emit(
        "cbt-update-progress",
        UpdateProgressPayload {
            stage,
            downloaded_bytes,
            total_bytes,
            percent,
            message: message.into(),
        },
    );
}

// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

fn parse_content_range_total(value: &str) -> Option<u64> {
    let total_part = value.rsplit('/').next()?.trim();
    if total_part == "*" || total_part.is_empty() {
        return None;
    }
    total_part.parse::<u64>().ok()
}

#[cfg(target_os = "windows")]
async fn download_installer_resilient(
    app: &tauri::AppHandle,
    url: &str,
    installer_path: &std::path::Path,
    expected_hash_norm: Option<&str>,
) -> Result<(u64, u64), String> {
    use sha2::{Digest, Sha256};
    use std::io::{BufReader, Read, Seek, SeekFrom, Write};
    use std::os::windows::process::CommandExt;
    use std::process::Command;

    const CREATE_NO_WINDOW: u32 = 0x08000000;
    const MAX_ATTEMPTS: usize = 8;

    let mut file = std::fs::OpenOptions::new()
        .create(true)
        .write(true)
        .truncate(true)
        .read(true)
        .open(installer_path)
        .map_err(|e| format!("Unable to create temporary installer: {}", e))?;

    let mut downloaded: u64 = 0;
    let mut total_bytes: u64 = 0;

    for attempt in 1..=MAX_ATTEMPTS {
        let force_http1 = attempt <= 6;
        let mut client_builder = reqwest::Client::builder()
            .user_agent(concat!("SchMgtPortal-CBT-Updater/", env!("CARGO_PKG_VERSION")))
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

        let attempt_res: Result<(), String> = async {
            let mut response = req
                .send()
                .await
                .map_err(|e| format!("Failed to reach update server: {}", e))?;

            let status = response.status();
            if status == reqwest::StatusCode::RANGE_NOT_SATISFIABLE
                && total_bytes > 0
                && downloaded >= total_bytes
            {
                return Ok(());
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
            let mut last_emitted_bytes = downloaded;
            let status_msg = if attempt > 1 {
                format!("Resuming download (attempt {}/{})...", attempt, MAX_ATTEMPTS)
            } else {
                "Downloading SchMgt UniPort installer...".to_string()
            };
            emit_update_progress(app, "downloading", downloaded, total_bytes, last_percent, &status_msg);

            while let Some(chunk) = response
                .chunk()
                .await
                .map_err(|e| format!("Download interrupted: {}", e))?
            {
                file.write_all(&chunk)
                    .map_err(|e| format!("Failed writing update file: {}", e))?;
                downloaded += chunk.len() as u64;

                let percent = if total_bytes > 0 {
                    ((downloaded.saturating_mul(100) / total_bytes).min(99)) as u8
                } else {
                    (downloaded / 262_144).min(95) as u8
                };

                if percent > last_percent || downloaded.saturating_sub(last_emitted_bytes) >= 131_072 {
                    last_percent = percent;
                    last_emitted_bytes = downloaded;
                    emit_update_progress(
                        app,
                        "downloading",
                        downloaded,
                        total_bytes,
                        percent,
                        &status_msg,
                    );
                }
            }

            file.flush()
                .map_err(|e| format!("Failed to finalize installer file: {}", e))?;

            if total_bytes > 0 && downloaded < total_bytes {
                return Err(format!(
                    "Incomplete download ({} / {} bytes received)",
                    downloaded, total_bytes
                ));
            }
            Ok(())
        }
        .await;

        match attempt_res {
            Ok(()) => break,
            Err(err) => {
                if attempt == MAX_ATTEMPTS {
                    drop(file);
                    // Native Windows curl.exe Schannel fallback if all reqwest streams failed
                    emit_update_progress(
                        app,
                        "downloading",
                        downloaded,
                        total_bytes,
                        if total_bytes > 0 { ((downloaded.saturating_mul(100) / total_bytes).min(95)) as u8 } else { 10 },
                        "Retrying installer download via system transport...",
                    );
                    let curl_path = std::env::var("SystemRoot")
                        .ok()
                        .map(|r| std::path::PathBuf::from(r).join("System32").join("curl.exe"))
                        .filter(|p| p.exists())
                        .unwrap_or_else(|| std::path::PathBuf::from("curl.exe"));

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
        "Verifying downloaded installer package...",
    );

    if downloaded < 1_000_000 {
        let _ = std::fs::remove_file(installer_path);
        return Err("Downloaded update package appears incomplete. Please try again.".to_string());
    }

    let verify_file = std::fs::File::open(installer_path)
        .map_err(|e| format!("Unable to verify downloaded installer: {}", e))?;
    let mut reader = BufReader::new(verify_file);
    let mut magic = [0u8; 2];
    if reader.read_exact(&mut magic).is_err() || magic != *b"MZ" {
        let _ = std::fs::remove_file(installer_path);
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
            return Err(format!(
                "Security check failed: installer SHA-256 mismatch (expected {}..., got {}...).",
                &expected[..12],
                &actual[..12]
            ));
        }
    }

    Ok((downloaded, reported))
}

#[tauri::command]
async fn download_and_install_update(
    app: tauri::AppHandle,
    url: String,
    expected_sha256: Option<String>,
    launch_uniport: Option<bool>,
) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        use std::process::Command;

        const CREATE_NO_WINDOW: u32 = 0x08000000;
        let switch_to_uniport = launch_uniport.unwrap_or(false);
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
            "Connecting to SchMgtPortal update server...",
        );

        let temp_dir = std::env::temp_dir();
        let installer_path = temp_dir.join("schmgtportal-cbt-update.exe");
        let _ = std::fs::remove_file(&installer_path);
        let _ = std::fs::remove_file(temp_dir.join("schmgtportal-cbt-updater.bat"));

        let (downloaded_bytes, reported_total) = download_installer_resilient(
            &app,
            &url,
            &installer_path,
            expected_hash_norm.as_deref(),
        )
        .await?;

        // 2. Prepare completely hidden background PowerShell updater (zero visible CMD window)
        let current_exe = std::env::current_exe().map_err(|e| e.to_string())?;
        let pid = std::process::id();
        let ps_escape = |s: &str| s.replace('\'', "''");
        let installer_escaped = ps_escape(&installer_path.to_string_lossy());
        let exe_escaped = ps_escape(&current_exe.to_string_lossy());

        let ps_path = temp_dir.join("schmgtportal-cbt-updater.ps1");
        let launch_target_block = if switch_to_uniport {
            "$uniportExe = Join-Path $env:LOCALAPPDATA 'SchMgt UniPort\\schmgt-uniport.exe'\r\n\
            if (-not (Test-Path -LiteralPath $uniportExe)) { $uniportExe = Join-Path ${env:ProgramFiles} 'SchMgt UniPort\\schmgt-uniport.exe' }\r\n\
            if (Test-Path -LiteralPath $uniportExe) { Start-Process -FilePath $uniportExe }\r\n"
                .to_string()
        } else {
            format!(
                "$targetExe = '{exe}'\r\nif (Test-Path -LiteralPath $targetExe) {{ Start-Process -FilePath $targetExe }}\r\n",
                exe = exe_escaped
            )
        };
        let ps_content = format!(
            "$ErrorActionPreference = 'SilentlyContinue'\r\n\
            $installer = '{installer}'\r\n\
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
            {launch_block}\
            Remove-Item -LiteralPath $installer -Force -ErrorAction SilentlyContinue\r\n\
            Remove-Item -LiteralPath $PSCommandPath -Force -ErrorAction SilentlyContinue\r\n",
            installer = installer_escaped,
            pid = pid,
            launch_block = launch_target_block
        );
        std::fs::write(&ps_path, ps_content).map_err(|e| e.to_string())?;

        let powershell_bin = std::env::var("SystemRoot")
            .ok()
            .map(|root| {
                std::path::PathBuf::from(root)
                    .join("System32")
                    .join("WindowsPowerShell")
                    .join("v1.0")
                    .join("powershell.exe")
            })
            .filter(|p| p.exists())
            .unwrap_or_else(|| std::path::PathBuf::from("powershell.exe"));

        emit_update_progress(
            &app,
            "installing",
            downloaded_bytes,
            reported_total,
            100,
            if switch_to_uniport {
                "Installing & launching SchMgt UniPort..."
            } else {
                "Installing update & restarting SchMgtPortal CBT..."
            },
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

        // Give the webview ~850ms to render the Installing/Restarting stage cleanly before exit
        let app_handle = app.clone();
        std::thread::spawn(move || {
            std::thread::sleep(std::time::Duration::from_millis(850));
            app_handle.exit(0);
        });

        Ok(())
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = (app, url, expected_sha256, launch_uniport);
        Err("In-app silent installer is supported on Windows desktop. On mobile, update via APK download.".to_string())
    }
}

#[tauri::command]
async fn send_system_notification(
    title: String,
    body: String,
    only_if_fallback: Option<bool>,
) -> Result<(), String> {
    // If WebView2 already dispatched a native Web Notification, skip duplicate toast
    if only_if_fallback.unwrap_or(false) {
        return Ok(());
    }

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
             $xml.LoadXml('<toast><visual><binding template=\"ToastGeneric\"><text>{}</text><text>{}</text></binding></visual></toast>'); \
             $toast = [Windows.UI.Notifications.ToastNotification]::new($xml); \
             [Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier('{{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}}\\WindowsPowerShell\\v1.0\\powershell.exe').Show($toast);",
            safe_title, safe_body
        );

        let _ = Command::new("powershell")
            .creation_flags(CREATE_NO_WINDOW)
            .args(["-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-Command", &ps_script])
            .spawn();

        Ok(())
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = (title, body);
        Ok(())
    }
}

// ── Windows-Key Blocking via Low-Level Keyboard Hook ──────────────────────────
// Uses raw Win32 FFI (no external crates required).
// WH_KEYBOARD_LL lets us intercept every keypress before the OS acts on it.
#[cfg(target_os = "windows")]
mod win_hook {
    use std::sync::atomic::{AtomicPtr, Ordering};
    use std::thread;

    // --- Raw Win32 type aliases ---
    type HINSTANCE = isize;
    type HHOOK     = isize;
    type WPARAM    = usize;
    type LPARAM    = isize;
    type LRESULT   = isize;
    type DWORD     = u32;

    const WH_KEYBOARD_LL: i32 = 13;
    const WM_KEYDOWN:     u32 = 0x0100;
    const WM_SYSKEYDOWN:  u32 = 0x0104;
    const VK_LWIN:        DWORD = 0x5B;
    const VK_RWIN:        DWORD = 0x5C;

    #[repr(C)]
    struct KBDLLHOOKSTRUCT {
        vk_code:  DWORD,
        scan_code: DWORD,
        flags:    DWORD,
        time:     DWORD,
        dw_extra_info: usize,
    }

    #[link(name = "user32")]
    extern "system" {
        fn SetWindowsHookExW(id_hook: i32, lpfn: HookProc, hmod: HINSTANCE, dw_thread_id: DWORD) -> HHOOK;
        fn CallNextHookEx(hhk: HHOOK, n_code: i32, w_param: WPARAM, l_param: LPARAM) -> LRESULT;
        fn UnhookWindowsHookEx(hhk: HHOOK) -> i32;
        fn GetMessageW(lp_msg: *mut [u8; 48], h_wnd: isize, msg_filter_min: u32, msg_filter_max: u32) -> i32;
    }

    type HookProc = unsafe extern "system" fn(n_code: i32, w_param: WPARAM, l_param: LPARAM) -> LRESULT;

    static HOOK_HANDLE: AtomicPtr<()> = AtomicPtr::new(std::ptr::null_mut());

    unsafe extern "system" fn keyboard_proc(n_code: i32, w_param: WPARAM, l_param: LPARAM) -> LRESULT {
        if n_code >= 0 {
            let msg = w_param as u32;
            if msg == WM_KEYDOWN || msg == WM_SYSKEYDOWN {
                let kb = &*(l_param as *const KBDLLHOOKSTRUCT);
                // Block Left Win + Right Win keys
                if kb.vk_code == VK_LWIN || kb.vk_code == VK_RWIN {
                    return 1; // Non-zero = swallow the event
                }
            }
        }
        let h = HOOK_HANDLE.load(Ordering::SeqCst) as HHOOK;
        CallNextHookEx(h, n_code, w_param, l_param)
    }

    /// Installs the low-level hook on a dedicated background thread.
    /// The thread runs a GetMessage pump to keep the hook alive.
    pub fn install() {
        thread::spawn(|| {
            unsafe {
                let hook = SetWindowsHookExW(WH_KEYBOARD_LL, keyboard_proc, 0, 0);
                if hook == 0 {
                    eprintln!("[CBT] Failed to install keyboard hook.");
                    return;
                }
                HOOK_HANDLE.store(hook as *mut (), Ordering::SeqCst);
                eprintln!("[CBT] Windows key blocked (hook installed).");

                // Message pump — required to keep the hook alive
                let mut msg = [0u8; 48];
                while GetMessageW(&mut msg, 0, 0, 0) > 0 {}

                UnhookWindowsHookEx(hook);
            }
        });
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    // Install Windows-key block hook on Windows before the app starts
    #[cfg(target_os = "windows")]
    win_hook::install();

    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_sql::Builder::default().build())
        .plugin(tauri_plugin_store::Builder::default().build())
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_process::init())
        .invoke_handler(tauri::generate_handler![
            greet,
            download_and_install_update,
            send_system_notification
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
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
