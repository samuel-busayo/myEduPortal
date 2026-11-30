use base64::Engine as _;
#[cfg(target_os = "windows")]
use futures_util::StreamExt;
use serde::Serialize;
#[cfg(target_os = "windows")]
use std::io::{Read, Write};
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use tauri::{AppHandle, Emitter, Manager};
#[cfg(not(mobile))]
use tauri::{WebviewUrl, WebviewWindowBuilder};

static EXAM_KIOSK_ACTIVE: AtomicBool = AtomicBool::new(false);

#[cfg_attr(not(target_os = "windows"), allow(dead_code))]
#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
struct UpdateProgressPayload {
    stage: String,
    downloaded_bytes: u64,
    total_bytes: u64,
    percent: u8,
    message: String,
}

#[cfg_attr(not(target_os = "windows"), allow(dead_code))]
fn emit_update_progress(
    app: &AppHandle,
    stage: &str,
    downloaded_bytes: u64,
    total_bytes: u64,
    percent: u8,
    message: impl Into<String>,
) {
    let payload = UpdateProgressPayload {
        stage: stage.to_string(),
        downloaded_bytes,
        total_bytes,
        percent: percent.min(100),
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

#[tauri::command]
async fn download_and_install_update(app: AppHandle, url: String) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        use std::process::Command;

        const CREATE_NO_WINDOW: u32 = 0x08000000;

        emit_update_progress(
            &app,
            "downloading",
            0,
            0,
            0,
            "Connecting to SchMgt UniPort release server...",
        );

        let client = reqwest::Client::builder()
            .user_agent(concat!("SchMgt-UniPort-Updater/", env!("CARGO_PKG_VERSION")))
            .build()
            .map_err(|e| format!("HTTP client error: {}", e))?;

        let response = client
            .get(&url)
            .send()
            .await
            .map_err(|e| format!("Failed to reach update server: {}", e))?;

        if !response.status().is_success() {
            return Err(format!("Update server returned HTTP {}", response.status()));
        }

        let total_bytes = response.content_length().unwrap_or(0);
        let temp_dir = std::env::temp_dir();
        let installer_path = temp_dir.join("schmgt-uniport-update-setup.exe");
        let _ = std::fs::remove_file(&installer_path);

        let (downloaded_bytes, reported_total) = {
            let file = std::fs::File::create(&installer_path)
                .map_err(|e| format!("Unable to create temporary installer file: {}", e))?;
            let mut writer = std::io::BufWriter::new(file);
            let mut stream = response.bytes_stream();
            let mut downloaded: u64 = 0;
            let mut last_emit = std::time::Instant::now();

            while let Some(chunk_res) = stream.next().await {
                let chunk = chunk_res.map_err(|e| format!("Download interrupted: {}", e))?;
                writer
                    .write_all(&chunk)
                    .map_err(|e| format!("Failed saving installer bytes: {}", e))?;
                downloaded += chunk.len() as u64;

                if last_emit.elapsed() >= std::time::Duration::from_millis(120) {
                    let pct = if total_bytes > 0 {
                        ((downloaded * 100) / total_bytes).min(98) as u8
                    } else {
                        0
                    };
                    emit_update_progress(
                        &app,
                        "downloading",
                        downloaded,
                        total_bytes,
                        pct,
                        "Downloading SchMgt UniPort installer...",
                    );
                    last_emit = std::time::Instant::now();
                }
            }

            writer.flush().map_err(|e| e.to_string())?;
            let reported = if total_bytes > 0 { total_bytes } else { downloaded };
            emit_update_progress(
                &app,
                "verifying",
                downloaded,
                reported,
                99,
                "Verifying downloaded installer package...",
            );

            if downloaded < 1_000_000 {
                drop(writer);
                let _ = std::fs::remove_file(&installer_path);
                return Err("Downloaded update package appears incomplete. Please try again.".to_string());
            }

            (downloaded, reported)
        };

        {
            let mut f = std::fs::File::open(&installer_path)
                .map_err(|e| format!("Unable to verify downloaded installer: {}", e))?;
            let mut magic = [0u8; 2];
            if f.read_exact(&mut magic).is_err() || magic != *b"MZ" {
                drop(f);
                let _ = std::fs::remove_file(&installer_path);
                return Err("Downloaded file is not a valid Windows installer.".to_string());
            }
        }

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
            app_handle.exit(0);
        });

        Ok(())
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = (app, url);
        Err("In-app Windows silent installer runs on Windows desktop; mobile updates via APK service.".to_string())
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
            .args([
                "-NoProfile",
                "-NonInteractive",
                "-WindowStyle",
                "Hidden",
                "-Command",
                &ps_script,
            ])
            .spawn();

        Ok(())
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = (title, body);
        Ok(())
    }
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
        .invoke_handler(tauri::generate_handler![
            greet,
            set_exam_active,
            save_download_file,
            open_in_app_browser,
            download_and_install_update,
            send_system_notification
        ])
        .run(tauri::generate_context!())
        .expect("error while running SchMgt UniPort application");
}

