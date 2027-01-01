//! "Open Urooj when I log in": one value in this person's own list of programs that Windows starts at sign-in. Only
//! theirs, never the whole computer's, even when Urooj runs as administrator. The uninstaller removes a value of this
//! name (Tauri's NSIS template), so the name must stay the product name.

#[cfg(windows)]
mod windows {
    use windows_registry::{Result, CURRENT_USER};

    const NAME: &str = "Urooj";
    const RUN: &str = r"Software\Microsoft\Windows\CurrentVersion\Run";
    /// Task Manager and Settings keep their own switch here: an odd first byte means turned off there.
    const APPROVED: &str = r"Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run";

    pub fn is_on() -> bool {
        let listed = CURRENT_USER.open(RUN).and_then(|k| k.get_string(NAME)).is_ok();
        let refused = CURRENT_USER
            .open(APPROVED)
            .and_then(|k| k.get_value(NAME))
            .is_ok_and(|v| v.first().is_some_and(|b| b & 1 == 1));
        listed && !refused
    }

    fn command() -> Option<String> {
        std::env::current_exe().ok().map(|exe| format!("\"{}\" {}", exe.display(), crate::HIDDEN))
    }

    /// Urooj may have moved since it was turned on: the list then gets its new place.
    pub fn refresh() {
        let Ok(key) = CURRENT_USER.options().read().write().open(RUN) else { return };
        if let (Ok(listed), Some(command)) = (key.get_string(NAME), command()) {
            if listed != command {
                let _ = key.set_string(NAME, command);
            }
        }
    }

    fn turn_on() -> Result<()> {
        let Some(command) = command() else { return Ok(()) };
        CURRENT_USER.create(RUN)?.set_string(NAME, command)?;
        // The person has just turned it on here, so an older "off" from Task Manager goes.
        if let Ok(key) = CURRENT_USER.options().read().write().open(APPROVED) {
            let _ = key.remove_value(NAME);
        }
        Ok(())
    }

    pub fn set(on: bool) {
        let _ = if on {
            turn_on()
        } else {
            CURRENT_USER.options().read().write().open(RUN).and_then(|k| k.remove_value(NAME))
        };
    }
}

#[cfg(windows)]
pub use windows::{is_on, refresh, set};

#[cfg(not(windows))]
pub fn is_on() -> bool {
    false
}
#[cfg(not(windows))]
pub fn set(_: bool) {}
#[cfg(not(windows))]
pub fn refresh() {}
