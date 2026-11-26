// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

#[tauri::command]
async fn download_and_install_update(app: tauri::AppHandle, url: String) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        use std::process::Command;

        // 1. Download installer (fail loudly on non-200 HTTP responses)
        let response = reqwest::get(&url)
            .await
            .map_err(|e| e.to_string())?
            .error_for_status()
            .map_err(|e| e.to_string())?;
        let bytes = response.bytes().await.map_err(|e| e.to_string())?;

        let temp_dir = std::env::temp_dir();
        let installer_path = temp_dir.join("schmgtportal-cbt-update.exe");
        std::fs::write(&installer_path, bytes).map_err(|e| e.to_string())?;

        // 2. Get current executable path
        let current_exe = std::env::current_exe().map_err(|e| e.to_string())?;
        
        // 3. Create a batch script
        let bat_path = temp_dir.join("schmgtportal-cbt-updater.bat");
        let bat_content = format!(
            "@echo off\r\n\
            echo Updating SchMgtPortal CBT...\r\n\
            timeout /t 3 /nobreak > nul\r\n\
            \"{}\" /S\r\n\
            start \"\" \"{}\"\r\n\
            del \"%~f0\"\r\n",
            installer_path.display(),
            current_exe.display()
        );
        std::fs::write(&bat_path, bat_content).map_err(|e| e.to_string())?;

        // 4. Execute the batch script detached
        Command::new("cmd")
            .args(["/C", bat_path.to_str().unwrap()])
            .spawn()
            .map_err(|e| e.to_string())?;

        // 5. Exit current app cleanly
        app.exit(0);

        Ok(())
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = (app, url);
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
