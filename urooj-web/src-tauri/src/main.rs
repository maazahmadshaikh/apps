// Urooj for Windows: the web app in a window of its own, with a tray icon that shows the next prayer and prayer alerts
// that come with the window closed. Places, settings and prayer times stay on the computer; only Quran audio, downloaded
// translations and links use the internet, as on the web.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod plan;
mod startup;

use plan::{Plan, Watch};
use std::path::PathBuf;
use std::sync::atomic::{AtomicU32, Ordering};
use std::sync::Mutex;
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIcon, TrayIconBuilder, TrayIconEvent};
use tauri::webview::NewWindowResponse;
use tauri::{AppHandle, Manager, RunEvent, State, WebviewUrl, WebviewWindowBuilder, WindowEvent, Wry};

/// Given to Urooj when Windows starts it at sign-in: only the tray icon appears.
pub const HIDDEN: &str = "--hidden";
const MAIN: &str = "main";

/// Seconds (awake) without a word from the page, which writes every hour. Then it has probably crashed, and it is loaded
/// again; if that doesn't help, in a new window.
const QUIET_LIMIT: u32 = 3 * 3600;
const QUIET_AFTER_RELOAD: u32 = 300;
struct Quiet(AtomicU32);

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
    } else {
        // Its window couldn't be made again earlier (look_after_the_page).
        open_window_soon(app, true);
    }
}

/// Opens a web page in the person's browser. Only web addresses: never files or programs.
fn open_outside(url: &tauri::Url) {
    if matches!(url.scheme(), "https" | "http") {
        let url = url.to_string();
        // Not inside WebView2's own callback: starting a browser can take a moment.
        std::thread::spawn(move || {
            let answer = open_in_browser(&url);
            eprintln!("link {url}: {answer}");
        });
    }
}

/// Above 32 means it worked (ShellExecuteW).
#[cfg(windows)]
fn open_in_browser(url: &str) -> isize {
    use windows_sys::Win32::System::Com::{CoInitializeEx, CoUninitialize, COINIT_APARTMENTTHREADED, COINIT_DISABLE_OLE1DDE};
    use windows_sys::Win32::UI::{Shell::ShellExecuteW, WindowsAndMessaging::SW_SHOWNORMAL};
    let wide = |s: &str| s.encode_utf16().chain(Some(0)).collect::<Vec<u16>>();
    let (verb, url) = (wide("open"), wide(url));
    // SAFETY: both strings end in zero and live until the call is over; COM is closed only if it was opened here.
    unsafe {
        let com = CoInitializeEx(std::ptr::null(), (COINIT_APARTMENTTHREADED | COINIT_DISABLE_OLE1DDE) as u32);
        let none = std::ptr::null();
        let answer = ShellExecuteW(std::ptr::null_mut(), verb.as_ptr(), url.as_ptr(), none, none, SW_SHOWNORMAL) as isize;
        if com >= 0 {
            CoUninitialize();
        }
        answer
    }
}
#[cfg(not(windows))]
fn open_in_browser(_: &str) -> isize {
    0
}

/// The page's own address inside the app, and nothing else.
fn is_own_page(url: &tauri::Url) -> bool {
    url.origin().ascii_serialization() == "https://tauri.localhost"
}

fn saved_watch(app: &AppHandle) -> Option<PathBuf> {
    app.path().app_local_data_dir().ok().map(|d| d.join("alerts.json"))
}

/// Written beside the old file first, so that a power cut never leaves half a file.
fn save(app: &AppHandle) {
    // The page and the clock both save: one at a time, each with what is true at that moment.
    static ONE_AT_A_TIME: Mutex<()> = Mutex::new(());
    let _one = ONE_AT_A_TIME.lock().unwrap();
    let Some(file) = saved_watch(app) else { return };
    let Ok(bytes) = serde_json::to_vec(&*app.state::<Mutex<Watch>>().lock().unwrap()) else { return };
    let new = file.with_extension("new");
    let _ = file.parent().map(std::fs::create_dir_all);
    if std::fs::write(&new, bytes).is_ok() {
        let _ = std::fs::rename(new, file);
    }
}

/// The prayer times of the coming weeks, in the interface language. Sent at the start, after every change and every hour.
#[tauri::command]
fn set_plan(app: AppHandle, watch: State<Mutex<Watch>>, quiet: State<Quiet>, plan: Plan) {
    watch.lock().unwrap().plan = plan;
    quiet.0.store(0, Ordering::Relaxed);
    save(&app);
    show_labels(&app);
    show_next(&app);
}

#[tauri::command]
fn play_chime() {
    chime();
}

#[tauri::command]
fn starts_with_windows() -> bool {
    startup::is_on()
}

/// Returns what is true afterwards, so that the switch never claims more than Windows accepted.
#[tauri::command]
fn set_starts_with_windows(on: bool) -> bool {
    startup::set(on);
    startup::is_on()
}

fn show_labels(app: &AppHandle) {
    let labels = app.state::<Mutex<Watch>>().lock().unwrap().plan.labels.clone();
    let tray = app.state::<Tray>();
    if !labels.open.is_empty() && !labels.quit.is_empty() {
        let _ = tray.open.set_text(labels.open);
        let _ = tray.quit.set_text(labels.quit);
    }
}

fn show_next(app: &AppHandle) {
    let line = app.state::<Mutex<Watch>>().lock().unwrap().next(now()).map(|e| e.line.clone());
    let tray = app.state::<Tray>();
    let _ = tray.next.set_text(line.as_deref().unwrap_or("Urooj"));
    let _ = tray.icon.set_tooltip(Some(line.map_or("Urooj".to_string(), |l| format!("Urooj · {l}"))));
}

fn watch_the_clock(app: AppHandle) {
    std::thread::spawn(move || {
        let (mut shown, mut before) = (0.0, now());
        loop {
            let t = now();
            // Awake again, perhaps in another city: the page looks where it is and sends the times of that place.
            if t - before > 60.0 {
                if let Some(window) = app.get_webview_window(MAIN) {
                    let _ = window.eval("dispatchEvent(new Event('urooj-awake'))");
                }
            }
            before = t;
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
            if !due.is_empty() {
                save(&app);
            }
            if !due.is_empty() || (t - shown).abs() >= 30.0 {
                show_next(&app);
                shown = t;
            }
            look_after_the_page(&app);
            std::thread::sleep(Duration::from_secs(1));
        }
    });
}

fn look_after_the_page(app: &AppHandle) {
    let quiet = app.state::<Quiet>().0.fetch_add(1, Ordering::Relaxed);
    let limit = quiet_limit();
    let window = app.get_webview_window(MAIN);
    if quiet == limit {
        if let Some(window) = window {
            let _ = window.reload();
        }
    } else if quiet > limit + QUIET_AFTER_RELOAD {
        app.state::<Quiet>().0.store(0, Ordering::Relaxed);
        let visible = window.as_ref().is_some_and(|w| w.is_visible().unwrap_or(false));
        if let Some(window) = window {
            let _ = window.destroy();
        }
        open_window_soon(app, visible);
    }
}

/// On a thread of its own: making a window can take long, and must neither hold up the clock nor wait for the main thread
/// that it needs. If it fails, look_after_the_page tries again after a few minutes.
fn open_window_soon(app: &AppHandle, visible: bool) {
    let app = app.clone();
    std::thread::spawn(move || {
        static ONE_AT_A_TIME: Mutex<()> = Mutex::new(());
        let _one = ONE_AT_A_TIME.lock().unwrap();
        std::thread::sleep(Duration::from_secs(1)); // until the old one is gone
        if app.get_webview_window(MAIN).is_some() {
            return show_if(&app, visible);
        }
        if open_window(&app, visible).is_err() {
            app.state::<Quiet>().0.store(quiet_limit(), Ordering::Relaxed);
        }
    });
}

fn show_if(app: &AppHandle, visible: bool) {
    if visible {
        show(app);
    }
}

/// The build machine can't wait three hours (tools/desktop/e2e.ts).
fn quiet_limit() -> u32 {
    std::env::var("UROOJ_QUIET_LIMIT").ok().and_then(|v| v.parse().ok()).unwrap_or(QUIET_LIMIT)
}

fn open_window(app: &AppHandle, visible: bool) -> tauri::Result<()> {
    WebviewWindowBuilder::new(app, MAIN, WebviewUrl::default())
        .title("Urooj")
        .inner_size(1120.0, 780.0)
        .min_inner_size(380.0, 560.0)
        .center()
        .theme(Some(tauri::Theme::Dark))
        // Part of the address that the page's settings are stored under: never change it.
        .use_https_scheme(true)
        .visible(visible)
        .on_new_window(|url, _| {
            open_outside(&url);
            NewWindowResponse::Deny
        })
        .on_navigation(|url| {
            let own = is_own_page(url);
            if !own {
                open_outside(url);
            }
            own
        })
        .build()?;
    Ok(())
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
        .manage(Mutex::new(Watch::default()))
        .manage(Quiet(AtomicU32::new(0)))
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

            // What was saved rings from the first second, before the page is there.
            let saved = saved_watch(&handle).and_then(|f| std::fs::read(f).ok());
            *app.state::<Mutex<Watch>>().lock().unwrap() = Watch::restored(saved.as_deref(), now());
            show_labels(&handle);
            show_next(&handle);

            open_window(&handle, !std::env::args().any(|a| a == HIDDEN))?;
            startup::refresh();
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
        .build(tauri::generate_context!())
        .expect("Urooj couldn't start")
        // Urooj lives in the tray: having no window for a moment (look_after_the_page) doesn't end it, Quit does.
        .run(|_, event| {
            if let RunEvent::ExitRequested { code: None, api, .. } = event {
                api.prevent_exit();
            }
        });
}
