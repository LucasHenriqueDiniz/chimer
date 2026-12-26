//! The icon of the open window: in its corner, and in the taskbar.
//!
//! Tauri gives the window one drawing of the .ico, and Windows resizes it for each
//! place. The .ico has one made for every size, so this hands over the right two,
//! read from the program's own file.

use tauri::Window;
use windows_sys::Win32::Foundation::LPARAM;
use windows_sys::Win32::System::LibraryLoader::GetModuleHandleW;
use windows_sys::Win32::UI::HiDpi::{GetDpiForWindow, GetSystemMetricsForDpi};
use windows_sys::Win32::UI::WindowsAndMessaging::{
    LoadImageW, SendMessageW, ICON_BIG, ICON_SMALL, IMAGE_ICON, LR_DEFAULTCOLOR, SM_CXSMICON,
    WM_SETICON,
};

/// The number `tauri-build` files the icon under.
const ICON_ID: usize = 32512;

/// The taskbar shows the "big" icon at 24 pixels on Windows 10 and 11, and not at
/// the 32 the system calls big. Given a 32 it shrinks it, and the bars of the
/// little window in the drawing blur.
const TASKBAR_ICON: i32 = 24;

/// Fits the icon to the scale of the screen the window is on. Anything that goes
/// wrong leaves the one Tauri had put there, which is right, only less sharp.
pub fn fit(window: &Window) {
    let Ok(hwnd) = window.hwnd() else { return };
    let hwnd = hwnd.0;
    // SAFETY: the window is alive, since Tauri just gave us its handle, and an icon
    // that failed to load comes back null and is not handed over.
    unsafe {
        let dpi = GetDpiForWindow(hwnd);
        let corner = GetSystemMetricsForDpi(SM_CXSMICON, dpi);
        let taskbar = TASKBAR_ICON * dpi as i32 / 96;
        for (slot, side) in [(ICON_SMALL, corner), (ICON_BIG, taskbar)] {
            let icon = LoadImageW(
                GetModuleHandleW(std::ptr::null()),
                ICON_ID as *const u16,
                IMAGE_ICON,
                side,
                side,
                LR_DEFAULTCOLOR,
            );
            if !icon.is_null() {
                SendMessageW(hwnd, WM_SETICON, slot as usize, icon as LPARAM);
            }
        }
    }
}
