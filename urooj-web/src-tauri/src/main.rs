// Urooj for Windows: the web app in a window of its own, with a tray icon that shows the next prayer and prayer alerts
// that come with the window closed. Nothing leaves the computer: no server, no account.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod plan;

use plan::{Plan, Watch};
use std::sync::Mutex;
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIcon, TrayIconBuilder, TrayIconEvent};
use tauri::webview::NewWindowResponse;
use tauri::{AppHandle, Manager, State, WebviewUrl, WebviewWindowBuilder, WindowEvent, Wry};
use tauri_plugin_autostart::ManagerExt;
use tauri_plugin_opener::OpenerExt;

/// Given to Urooj when Windows starts it at sign-in: only the tray icon appears.
const HIDDEN: &str = "--hidden";
const MAIN: &str = "main";

struct Tray {
    icon: TrayIcon<Wry>,
    next: MenuItem<Wry>,
    open: MenuItem<Wry>,
    quit: MenuItem<Wry>,
}

fn now() -> f64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_secs_f64()).unwrap_or(0.0)
}

fn show(app: &AppHandle) {
    if let Some(window) = app.get_webview_window(MAIN) {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
}

/// Opens a web page in the person's browser. Only web addresses: never files or programs.
fn open_outside(app: &AppHandle, url: &tauri::Url) {
    if matches!(url.scheme(), "https" | "http") {
        let _ = app.opener().open_url(url.as_str(), None::<&str>);
    }
}

/// The page's own address inside the app.
fn is_own_page(url: &tauri::Url) -> bool {
    url.host_str() == Some("tauri.localhost") || url.scheme() == "tauri"
}

/// The prayer times of the coming weeks, in the interface language. Sent at the start, after every change and every hour.
#[tauri::command]
fn set_plan(app: AppHandle, watch: State<Mutex<Watch>>, tray: State<Tray>, plan: Plan) {
    let _ = tray.open.set_text(&plan.labels.open);
    let _ = tray.quit.set_text(&plan.labels.quit);
    watch.lock().unwrap().plan = plan;
    show_next(&app);
}

#[tauri::command]
fn play_chime() {
    chime();
}

#[tauri::command]
fn starts_with_windows(app: AppHandle) -> bool {
    app.autolaunch().is_enabled().unwrap_or(false)
}

/// Returns what is true afterwards, so that the switch never claims more than Windows accepted.
#[tauri::command]
fn set_starts_with_windows(app: AppHandle, on: bool) -> bool {
    let _ = if on { app.autolaunch().enable() } else { app.autolaunch().disable() };
    starts_with_windows(app)
}

fn show_next(app: &AppHandle) {
    let line = app.state::<Mutex<Watch>>().lock().unwrap().next(now()).map(|e| e.line.clone());
    let tray = app.state::<Tray>();
    let _ = tray.next.set_text(line.as_deref().unwrap_or("Urooj"));
    let _ = tray.icon.set_tooltip(Some(line.map_or("Urooj".to_string(), |l| format!("Urooj · {l}"))));
}

fn watch_the_clock(app: AppHandle) {
    std::thread::spawn(move || {
        let mut shown = 0.0;
        loop {
            let t = now();
            let (due, sound) = {
                let state = app.state::<Mutex<Watch>>();
                let mut watch = state.lock().unwrap();
                (watch.due(t), watch.plan.sound)
            };
            for entry in &due {
                if sound {
                    chime();
                }
                notify(&app, &entry.title, &entry.body);
            }
            if !due.is_empty() || (t - shown).abs() >= 30.0 {
                show_next(&app);
                shown = t;
            }
            std::thread::sleep(Duration::from_secs(1));
        }
    });
}

#[cfg(windows)]
fn notify(app: &AppHandle, title: &str, body: &str) {
    use tauri_winrt_notification::{Duration, Toast};
    let handle = app.clone();
    // Silent: Urooj's own chime plays, if it is on.
    let _ = Toast::new(&app.config().identifier)
        .title(title)
        .text1(body)
        .sound(None)
        .duration(Duration::Long)
        .on_activated(move |_| {
            show(&handle);
            Ok(())
        })
        .show();
}

#[cfg(windows)]
fn chime() {
    use windows_sys::Win32::Media::Audio::{PlaySoundW, SND_ASYNC, SND_MEMORY, SND_NODEFAULT};
    // The same three notes as on the web (src/alerts.ts), rendered by tools/desktop/make-chime.mjs.
    static CHIME: &[u8] = include_bytes!("../assets/chime.wav");
    // SAFETY: with SND_MEMORY the first argument points to a whole WAV file, which lives as long as the program.
    unsafe {
        PlaySoundW(CHIME.as_ptr().cast(), std::ptr::null_mut(), SND_MEMORY | SND_ASYNC | SND_NODEFAULT);
    }
}

#[cfg(not(windows))]
fn notify(_: &AppHandle, _: &str, _: &str) {}
#[cfg(not(windows))]
fn chime() {}

fn main() {
    tauri::Builder::default()
        // First, so that a second start only brings the running Urooj to the front.
        .plugin(tauri_plugin_single_instance::init(|app, args, _| {
            if !args.iter().any(|a| a == HIDDEN) {
                show(app);
            }
        }))
        .plugin(tauri_plugin_autostart::init(tauri_plugin_autostart::MacosLauncher::LaunchAgent, Some(vec![HIDDEN])))
        .plugin(tauri_plugin_opener::init())
        .manage(Mutex::new(Watch::default()))
        .invoke_handler(tauri::generate_handler![set_plan, play_chime, starts_with_windows, set_starts_with_windows])
        .setup(|app| {
            let handle = app.handle().clone();

            // English until the page sends its own words.
            let next = MenuItem::with_id(app, "next", "Urooj", false, None::<&str>)?;
            let open = MenuItem::with_id(app, "open", "Open Urooj", true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&next, &PredefinedMenuItem::separator(app)?, &open, &quit])?;
            let icon = TrayIconBuilder::with_id("urooj")
                .icon(app.default_window_icon().expect("the app has an icon").clone())
                .tooltip("Urooj")
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| match event.id().as_ref() {
                    "open" => show(app),
                    "quit" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = event {
                        show(tray.app_handle());
                    }
                })
                .build(app)?;
            app.manage(Tray { icon, next, open, quit });

            let (for_links, for_pages) = (handle.clone(), handle.clone());
            WebviewWindowBuilder::new(app, MAIN, WebviewUrl::default())
                .title("Urooj")
                .inner_size(1120.0, 780.0)
                .min_inner_size(380.0, 560.0)
                .center()
                .theme(Some(tauri::Theme::Dark))
                // Part of the address that the page's settings are stored under: never change it.
                .use_https_scheme(true)
                .visible(!std::env::args().any(|a| a == HIDDEN))
                .on_new_window(move |url, _| {
                    open_outside(&for_links, &url);
                    NewWindowResponse::Deny
                })
                .on_navigation(move |url| {
                    let own = is_own_page(url);
                    if !own {
                        open_outside(&for_pages, url);
                    }
                    own
                })
                .build()?;

            watch_the_clock(handle);
            Ok(())
        })
        // Closing the window leaves Urooj in the tray, so that the alerts keep coming. Quit is in the tray's menu.
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                api.prevent_close();
                let _ = window.hide();
            }
        })
        .run(tauri::generate_context!())
        .expect("Urooj couldn't start");
}
