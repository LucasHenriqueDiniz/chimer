//! What the app costs while it is minimized: nobody is looking at it, but the
//! webview kept its page drawn and its memory held as if somebody were.

use std::sync::atomic::{AtomicBool, Ordering};

use tauri::{Manager, Window, WindowEvent};
use webview2_com::Microsoft::Web::WebView2::Win32::{
    ICoreWebView2_19, COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW,
    COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL,
};
use windows_core::Interface;

/// Windows says "resized" for minimizing, restoring and every step of dragging
/// an edge; only the first two matter here.
static RESTING: AtomicBool = AtomicBool::new(false);

pub fn when_minimized(window: &Window, event: &WindowEvent) {
    if !matches!(event, WindowEvent::Resized(_)) {
        return;
    }
    let resting = window.is_minimized().unwrap_or(false);
    if RESTING.swap(resting, Ordering::Relaxed) == resting {
        return;
    }
    let Some(webview) = window.get_webview_window(window.label()) else {
        return;
    };
    // Not `TrySuspend`, which saves more: it also stops scripts, and someone can
    // minimize the app halfway through applying a pack.
    let _ = webview.with_webview(move |platform| {
        let level = if resting {
            COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW
        } else {
            COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL
        };
        let controller = platform.controller();
        unsafe {
            let _ = controller.SetIsVisible(!resting);
            // Missing from a WebView2 older than 2023; then only the drawing stops.
            if let Ok(page) = controller
                .CoreWebView2()
                .and_then(|page| page.cast::<ICoreWebView2_19>())
            {
                let _ = page.SetMemoryUsageTargetLevel(level);
            }
        }
    });
}
