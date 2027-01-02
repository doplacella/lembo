use serde::Deserialize;
use std::ffi::c_void;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use tauri::{Emitter, Manager, WebviewWindow};
use windows::Win32::Foundation::{HWND, POINT, RECT};
use windows::Win32::Graphics::Gdi::{
    ClientToScreen, GetMonitorInfoW, MonitorFromPoint, MonitorFromWindow, MONITORINFO,
    MONITOR_DEFAULTTONEAREST, MONITOR_DEFAULTTONULL,
};
use windows::Win32::UI::Input::KeyboardAndMouse::{GetAsyncKeyState, VK_LBUTTON, VK_RBUTTON};
use windows::Win32::UI::WindowsAndMessaging::{
    GetClassNameW, GetCursorPos, GetForegroundWindow, GetWindowLongPtrW, GetWindowRect,
    GetWindowThreadProcessId, IsIconic, IsWindowVisible, SetWindowPos, WindowFromPoint,
    GWL_EXSTYLE, GWL_STYLE, HWND_TOPMOST, SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE, WS_CAPTION,
    WS_EX_TOPMOST, WS_THICKFRAME,
};

const WS_MAXIMIZE_BIT: u32 = 0x0100_0000;

static HIDE_IN_FULLSCREEN: AtomicBool = AtomicBool::new(true);

pub fn set_hide_in_fullscreen(enabled: bool) {
    HIDE_IN_FULLSCREEN.store(enabled, Ordering::SeqCst);
}

#[derive(Debug, Clone, Copy, Default, Deserialize)]
pub struct LogicalRect {
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
    #[serde(default, rename = "earWidth")]
    pub ear_width: f64,
}

#[derive(Debug, Clone, Copy)]
pub struct WindowTransform {
    pub hwnd_raw: isize,
    pub origin_x_px: i32,
    pub origin_y_px: i32,
    pub scale_factor: f64,
}

pub type SharedHitBox = Arc<Mutex<LogicalRect>>;
pub type SharedDockHitBox = Arc<Mutex<Option<LogicalRect>>>;
pub type SharedPopoverHitBox = Arc<Mutex<Option<LogicalRect>>>;
pub type SharedGalleryHitBox = Arc<Mutex<Option<LogicalRect>>>;
pub type SharedWindowTransform = Arc<Mutex<WindowTransform>>;

#[derive(Debug, Clone, Copy)]
struct OutsideClickSample {
    now: Instant,
    button_down: bool,
    inside: bool,
    same_process_target: bool,
    has_drag_session: bool,
    widgets_paused: bool,
    hidden_for_fullscreen: bool,
}

#[derive(Debug, Clone, Copy, Default)]
struct OutsideClickTracker {
    prev_button_down: bool,
    pending_outside_click: bool,
    last_emit_at: Option<Instant>,
}

impl OutsideClickTracker {
    fn reset(&mut self, button_down: bool) {
        self.prev_button_down = button_down;
        self.pending_outside_click = false;
    }

    fn update(&mut self, sample: OutsideClickSample) -> bool {
        if sample.widgets_paused || sample.hidden_for_fullscreen {
            self.reset(sample.button_down);
            return false;
        }

        let pressed_now = sample.button_down && !self.prev_button_down;
        let released_now = !sample.button_down && self.prev_button_down;
        self.prev_button_down = sample.button_down;

        if sample.inside || sample.has_drag_session {
            self.pending_outside_click = false;
            return false;
        }

        if pressed_now {
            self.pending_outside_click = !sample.same_process_target;
            return false;
        }

        if released_now && self.pending_outside_click {
            self.pending_outside_click = false;
            if sample.same_process_target {
                return false;
            }
            let cooled_down = match self.last_emit_at {
                None => true,
                Some(prev) => {
                    sample.now.saturating_duration_since(prev)
                        >= Duration::from_millis(OUTSIDE_CLICK_COOLDOWN_MS)
                }
            };
            if cooled_down {
                self.last_emit_at = Some(sample.now);
                return true;
            }
        }

        false
    }
}

#[derive(Debug, Clone, Copy, Default)]
struct OverlayHitBoxes {
    dock: Option<LogicalRect>,
    popover: Option<LogicalRect>,
    gallery: Option<LogicalRect>,
}

#[derive(Debug, Clone, Copy, Default)]
struct ForegroundSnapshot {
    hwnd_raw: isize,
    is_excluded_for_topmost: bool,
    is_topmost: bool,
    is_maximized: bool,
    is_fullscreen: bool,
}

#[derive(Debug, Clone, Copy, Default)]
struct TopmostTracker {
    prev_fg_raw: isize,
    prev_fg_maximized: bool,
}

fn is_shell_window_class(class_name: &str) -> bool {
    matches!(
        class_name,
        "Progman" | "WorkerW" | "Shell_TrayWnd" | "Shell_SecondaryTrayWnd"
    )
}

fn is_topmost_reassert_excluded_class(class_name: &str) -> bool {
    is_shell_window_class(class_name)
        || matches!(
            class_name,
            "Windows.UI.Core.CoreWindow"
                | "XamlExplorerHostIslandWindow"
                | "MultitaskingViewFrame"
                | "TaskListThumbnailWnd"
                | "NotifyIconOverflowWindow"
                | "ForegroundStaging"
        )
}

fn is_standard_maximized_style(style: u32) -> bool {
    let is_maximized = (style & WS_MAXIMIZE_BIT) != 0;
    let has_caption = (style & WS_CAPTION.0) == WS_CAPTION.0;
    let has_thickframe = (style & WS_THICKFRAME.0) != 0;
    is_maximized && (has_caption || has_thickframe)
}

fn should_reassert_topmost(
    main_has_topmost_style: bool,
    just_shown_from_fullscreen: bool,
    fg: ForegroundSnapshot,
    tracker: TopmostTracker,
) -> bool {
    if just_shown_from_fullscreen || !main_has_topmost_style {
        return true;
    }
    if fg.hwnd_raw == 0 || fg.is_excluded_for_topmost || fg.is_topmost {
        return false;
    }
    (fg.hwnd_raw != tracker.prev_fg_raw) || (fg.is_maximized && !tracker.prev_fg_maximized)
}

fn is_rect_covering_monitor(win: RECT, mon: RECT, tolerance: i32) -> bool {
    win.left <= mon.left + tolerance
        && win.top <= mon.top + tolerance
        && win.right >= mon.right - tolerance
        && win.bottom >= mon.bottom - tolerance
}

const HOVER_HIT_PAD_X: f64 = 2.0;
const HOVER_HIT_PAD_Y: f64 = 2.0;
const HOVER_HIT_TOP_PAD: f64 = 2.0;

const INTERNAL_HOLD_PAD_X: f64 = 6.0;
const INTERNAL_HOLD_PAD_Y: f64 = 6.0;
const INTERNAL_HOLD_TOP_PAD: f64 = 4.0;
const OUTSIDE_CLICK_COOLDOWN_MS: u64 = 350;

const DRAG_HIT_PAD_X: f64 = 0.0;
const DRAG_HIT_PAD_Y: f64 = 2.0;
const DRAG_HIT_TOP_PAD: f64 = 1.0;
const DRAG_EXIT_FALLBACK_MS: u64 = 80;
const DRAG_RELEASE_FALLBACK_MS: u64 = 180;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum DragFallbackAction {
    None,
    Exit,
    Cancel,
}

fn decide_drag_fallback(
    has_drag_session: bool,
    inside: bool,
    is_left_button_down: bool,
    exit_elapsed_ms: Option<u64>,
    release_elapsed_ms: Option<u64>,
) -> DragFallbackAction {
    if !has_drag_session {
        return DragFallbackAction::None;
    }
    if !is_left_button_down {
        if release_elapsed_ms.unwrap_or(0) >= DRAG_RELEASE_FALLBACK_MS {
            DragFallbackAction::Cancel
        } else {
            DragFallbackAction::None
        }
    } else if !inside && exit_elapsed_ms.unwrap_or(0) >= DRAG_EXIT_FALLBACK_MS {
        DragFallbackAction::Exit
    } else {
        DragFallbackAction::None
    }
}

fn is_valid_rect(rect: LogicalRect) -> bool {
    rect.x.is_finite()
        && rect.y.is_finite()
        && rect.width.is_finite()
        && rect.height.is_finite()
        && rect.width > 0.0
        && rect.height > 0.0
}

fn side_inset_for_y(rel_y: f64, rect: LogicalRect) -> f64 {
    if !rect.ear_width.is_finite() || rect.ear_width <= 0.0 {
        return 0.0;
    }
    let effective_ear = rect.ear_width.min(rect.width * 0.25);
    if rel_y > rect.y + rect.height * 0.5 {
        effective_ear
    } else {
        0.0
    }
}

fn is_point_in_rect_with_pad(
    rel_x: f64,
    rel_y: f64,
    rect: LogicalRect,
    pad_x: f64,
    pad_y: f64,
    top_pad: f64,
) -> bool {
    if !rel_x.is_finite() || !rel_y.is_finite() || !is_valid_rect(rect) {
        return false;
    }
    let side_inset = side_inset_for_y(rel_y, rect);
    rel_x >= (rect.x + side_inset - pad_x)
        && rel_x <= (rect.x + rect.width - side_inset + pad_x)
        && rel_y >= (rect.y - top_pad)
        && rel_y <= (rect.y + rect.height + pad_y)
}

pub fn is_point_in_drag_hit_box(rel_x: f64, rel_y: f64, rect: LogicalRect) -> bool {
    is_point_in_rect_with_pad(
        rel_x,
        rel_y,
        rect,
        DRAG_HIT_PAD_X,
        DRAG_HIT_PAD_Y,
        DRAG_HIT_TOP_PAD,
    )
}

fn evaluate_cursor_hit(
    rel_x: f64,
    rel_y: f64,
    rect: LogicalRect,
    is_left_button_down: bool,
    drag_started_outside: bool,
) -> (bool, u64) {
    if !rel_x.is_finite() || !rel_y.is_finite() || !is_valid_rect(rect) {
        return (false, 48);
    }

    let inside = if is_left_button_down && drag_started_outside {
        is_point_in_drag_hit_box(rel_x, rel_y, rect)
    } else {
        let (pad_x, pad_y, top_pad) = if is_left_button_down {
            (
                INTERNAL_HOLD_PAD_X,
                INTERNAL_HOLD_PAD_Y,
                INTERNAL_HOLD_TOP_PAD,
            )
        } else {
            (HOVER_HIT_PAD_X, HOVER_HIT_PAD_Y, HOVER_HIT_TOP_PAD)
        };
        is_point_in_rect_with_pad(rel_x, rel_y, rect, pad_x, pad_y, top_pad)
    };

    let near_top_zone = rel_y <= (rect.y + rect.height + 140.0);
    let sleep_ms = if inside || near_top_zone || is_left_button_down {
        16
    } else {
        48
    };
    (inside, sleep_ms)
}

#[cfg(test)]
fn evaluate_cursor_hit_with_popover(
    rel_x: f64,
    rel_y: f64,
    rect: LogicalRect,
    popover_rect: Option<LogicalRect>,
    is_left_button_down: bool,
    drag_started_outside: bool,
) -> (bool, u64) {
    evaluate_cursor_hit_with_overlays(
        rel_x,
        rel_y,
        rect,
        popover_rect,
        None,
        is_left_button_down,
        drag_started_outside,
    )
}

#[cfg(test)]
fn evaluate_cursor_hit_with_overlays(
    rel_x: f64,
    rel_y: f64,
    rect: LogicalRect,
    popover_rect: Option<LogicalRect>,
    gallery_rect: Option<LogicalRect>,
    is_left_button_down: bool,
    drag_started_outside: bool,
) -> (bool, u64) {
    evaluate_cursor_hit_with_all_overlays(
        rel_x,
        rel_y,
        rect,
        OverlayHitBoxes {
            dock: None,
            popover: popover_rect,
            gallery: gallery_rect,
        },
        is_left_button_down,
        drag_started_outside,
    )
}

fn evaluate_cursor_hit_with_all_overlays(
    rel_x: f64,
    rel_y: f64,
    rect: LogicalRect,
    overlays: OverlayHitBoxes,
    is_left_button_down: bool,
    drag_started_outside: bool,
) -> (bool, u64) {
    let (inside_main, main_sleep_ms) = evaluate_cursor_hit(
        rel_x,
        rel_y,
        rect,
        is_left_button_down,
        drag_started_outside,
    );
    if inside_main {
        return (true, 16);
    }

    let valid_cursor = rel_x.is_finite() && rel_y.is_finite();
    let is_external_drag = is_left_button_down && drag_started_outside;
    let (pad_x, pad_y) = if is_left_button_down {
        (INTERNAL_HOLD_PAD_X, INTERNAL_HOLD_PAD_Y)
    } else {
        (HOVER_HIT_PAD_X, HOVER_HIT_PAD_Y)
    };

    let mut max_bottom = rect.y + rect.height;

    // La dock principale staccata intercetta hover, clic, drag interni e drag file esterni (OLE)
    if let Some(dock) = overlays.dock.filter(|r| is_valid_rect(*r)) {
        let inside_dock = if !valid_cursor {
            false
        } else if is_external_drag {
            is_point_in_drag_hit_box(rel_x, rel_y, dock)
        } else {
            is_point_in_rect_with_pad(rel_x, rel_y, dock, pad_x, pad_y, pad_y)
        };
        if inside_dock {
            return (true, 16);
        }
        max_bottom = max_bottom.max(dock.y + dock.height);
    }

    // I drag esterni (file OLE) non devono mai agganciare popover o galleria widget flottanti
    if !valid_cursor || is_external_drag {
        let sleep_ms = if valid_cursor && rel_y <= (max_bottom + 140.0) {
            16
        } else {
            main_sleep_ms
        };
        return (false, sleep_ms);
    }

    let mut inside_overlay = false;

    if let Some(pop) = overlays.popover.filter(|r| is_valid_rect(*r)) {
        if is_point_in_rect_with_pad(rel_x, rel_y, pop, pad_x, pad_y, pad_y) {
            inside_overlay = true;
        }
        max_bottom = max_bottom.max(pop.y + pop.height);
    }

    if let Some(gal) = overlays.gallery.filter(|r| is_valid_rect(*r)) {
        if is_point_in_rect_with_pad(rel_x, rel_y, gal, pad_x, pad_y, pad_y) {
            inside_overlay = true;
        }
        max_bottom = max_bottom.max(gal.y + gal.height);
    }

    let sleep_ms = if inside_overlay || rel_y <= (max_bottom + 140.0) || is_left_button_down {
        16
    } else {
        main_sleep_ms
    };
    (inside_overlay, sleep_ms)
}

unsafe fn inspect_foreground_window(
    own_hwnd_raw: isize,
    origin_x_px: i32,
    origin_y_px: i32,
) -> ForegroundSnapshot {
    let fg = GetForegroundWindow();
    let fg_raw = fg.0 as isize;
    if fg.0.is_null() || fg_raw == own_hwnd_raw {
        return ForegroundSnapshot {
            hwnd_raw: fg_raw,
            is_excluded_for_topmost: true,
            ..Default::default()
        };
    }
    if !IsWindowVisible(fg).as_bool() || IsIconic(fg).as_bool() {
        return ForegroundSnapshot {
            hwnd_raw: fg_raw,
            is_excluded_for_topmost: true,
            ..Default::default()
        };
    }

    // Esclude le finestre della shell Windows (Desktop, Taskbar, Start, Alt+Tab)
    let mut class_buf = [0u16; 64];
    let len = GetClassNameW(fg, &mut class_buf) as usize;
    let cls = if len > 0 {
        String::from_utf16_lossy(&class_buf[..len])
    } else {
        String::new()
    };
    let is_shell = is_shell_window_class(&cls);
    let is_excluded_topmost = is_topmost_reassert_excluded_class(&cls);

    // Esclude altre finestre appartenenti allo stesso processo (es. finestra Impostazioni)
    let mut same_process = false;
    if own_hwnd_raw != 0 {
        let mut own_pid = 0u32;
        let mut fg_pid = 0u32;
        GetWindowThreadProcessId(HWND(own_hwnd_raw as *mut c_void), Some(&mut own_pid));
        GetWindowThreadProcessId(fg, Some(&mut fg_pid));
        same_process = own_pid != 0 && own_pid == fg_pid;
    }

    let fg_style = GetWindowLongPtrW(fg, GWL_STYLE) as u32;
    let fg_ex_style = GetWindowLongPtrW(fg, GWL_EXSTYLE) as u32;
    let is_maximized = (fg_style & WS_MAXIMIZE_BIT) != 0;
    let is_topmost = (fg_ex_style & WS_EX_TOPMOST.0) != 0;

    let mut is_fullscreen = false;
    if !is_shell && !same_process && !is_standard_maximized_style(fg_style) {
        let our_mon = MonitorFromPoint(
            POINT {
                x: origin_x_px + 20,
                y: origin_y_px + 10,
            },
            MONITOR_DEFAULTTONEAREST,
        );
        let fg_mon = MonitorFromWindow(fg, MONITOR_DEFAULTTONULL);
        if !fg_mon.is_invalid() && fg_mon == our_mon {
            let mut win_rect = RECT::default();
            let mut mon_info = MONITORINFO {
                cbSize: std::mem::size_of::<MONITORINFO>() as u32,
                ..Default::default()
            };
            if GetWindowRect(fg, &mut win_rect).is_ok()
                && GetMonitorInfoW(our_mon, &mut mon_info).as_bool()
            {
                is_fullscreen = is_rect_covering_monitor(win_rect, mon_info.rcMonitor, 2);
            }
        }
    }

    ForegroundSnapshot {
        hwnd_raw: fg_raw,
        is_excluded_for_topmost: same_process || is_excluded_topmost,
        is_topmost,
        is_maximized,
        is_fullscreen,
    }
}

unsafe fn is_point_on_own_process_window(pt: POINT) -> bool {
    let hwnd = WindowFromPoint(pt);
    if hwnd.0.is_null() {
        return false;
    }
    let mut pid = 0u32;
    GetWindowThreadProcessId(hwnd, Some(&mut pid));
    pid != 0 && pid == std::process::id()
}

fn reassert_window_topmost(window: &WebviewWindow, hwnd_raw: isize) {
    if hwnd_raw == 0 {
        return;
    }
    let _ = window.app_handle().run_on_main_thread(move || unsafe {
        let hwnd = HWND(hwnd_raw as *mut c_void);
        if !IsWindowVisible(hwnd).as_bool() {
            return;
        }
        let _ = SetWindowPos(
            hwnd,
            HWND_TOPMOST,
            0,
            0,
            0,
            0,
            SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE,
        );
        crate::acrylic::refresh_backdrop_zorder_async();
    });
}

pub fn spawn_cursor_hit_tester(
    window: WebviewWindow,
    hit_box: SharedHitBox,
    dock_hit_box: SharedDockHitBox,
    popover_hit_box: SharedPopoverHitBox,
    gallery_hit_box: SharedGalleryHitBox,
    transform: SharedWindowTransform,
) {
    std::thread::spawn(move || {
        let mut currently_ignoring = false;
        let mut hidden_for_fullscreen = false;
        let mut prev_left_button_down = false;
        let mut drag_started_outside = false;
        let mut drag_exit_since: Option<Instant> = None;
        let mut drag_release_since: Option<Instant> = None;
        let mut tracker = TopmostTracker::default();
        let mut outside_tracker = OutsideClickTracker::default();
        let mut last_fs_check = Instant::now();
        let mut sleep_ms = 16u64;

        loop {
            std::thread::sleep(Duration::from_millis(sleep_ms));

            let tf = *transform.lock().unwrap();

            // Controllo schermo intero e persistenza primo piano (HWND_TOPMOST) ogni ~220ms
            if last_fs_check.elapsed() >= Duration::from_millis(220) {
                last_fs_check = Instant::now();
                let fg = unsafe {
                    inspect_foreground_window(tf.hwnd_raw, tf.origin_x_px, tf.origin_y_px)
                };
                let want_hide = HIDE_IN_FULLSCREEN.load(Ordering::SeqCst) && fg.is_fullscreen;
                let mut just_shown = false;

                if want_hide && !hidden_for_fullscreen && window.hide().is_ok() {
                    hidden_for_fullscreen = true;
                    crate::acrylic::set_backdrop_fullscreen_hidden(true);
                } else if !want_hide && hidden_for_fullscreen && window.show().is_ok() {
                    hidden_for_fullscreen = false;
                    just_shown = true;
                    crate::acrylic::set_backdrop_fullscreen_hidden(false);
                }

                if !hidden_for_fullscreen && tf.hwnd_raw != 0 {
                    let main_hwnd = HWND(tf.hwnd_raw as *mut c_void);
                    let main_visible = unsafe { IsWindowVisible(main_hwnd).as_bool() };
                    if main_visible {
                        let main_ex = unsafe { GetWindowLongPtrW(main_hwnd, GWL_EXSTYLE) as u32 };
                        let main_has_topmost = (main_ex & WS_EX_TOPMOST.0) != 0;
                        if should_reassert_topmost(main_has_topmost, just_shown, fg, tracker) {
                            reassert_window_topmost(&window, tf.hwnd_raw);
                        }
                    }
                }

                tracker = TopmostTracker {
                    prev_fg_raw: fg.hwnd_raw,
                    prev_fg_maximized: fg.is_maximized,
                };
            }

            if hidden_for_fullscreen {
                outside_tracker.reset(false);
                continue;
            }

            let mut cursor = POINT::default();
            if unsafe { GetCursorPos(&mut cursor).is_err() } {
                continue;
            }

            let (origin_x, origin_y) = if tf.hwnd_raw != 0 {
                let mut client_pt = POINT { x: 0, y: 0 };
                let ok = unsafe {
                    ClientToScreen(HWND(tf.hwnd_raw as *mut c_void), &mut client_pt).as_bool()
                };
                if ok {
                    (client_pt.x, client_pt.y)
                } else {
                    (tf.origin_x_px, tf.origin_y_px)
                }
            } else {
                (tf.origin_x_px, tf.origin_y_px)
            };

            let scale = if tf.scale_factor.is_finite() && tf.scale_factor > 0.0 {
                tf.scale_factor
            } else {
                1.0
            };
            let rel_x = (cursor.x - origin_x) as f64 / scale;
            let rel_y = (cursor.y - origin_y) as f64 / scale;

            let rect = *hit_box.lock().unwrap();
            let dock_rect = *dock_hit_box.lock().unwrap();
            let popover_rect = *popover_hit_box.lock().unwrap();
            let gallery_rect = *gallery_hit_box.lock().unwrap();
            let is_left_button_down =
                unsafe { (GetAsyncKeyState(VK_LBUTTON.0 as i32) as u16 & 0x8000) != 0 };
            let is_right_button_down =
                unsafe { (GetAsyncKeyState(VK_RBUTTON.0 as i32) as u16 & 0x8000) != 0 };
            let any_button_down = is_left_button_down || is_right_button_down;
            if is_left_button_down && !prev_left_button_down {
                drag_started_outside = currently_ignoring;
            } else if !is_left_button_down {
                drag_started_outside = false;
            }
            prev_left_button_down = is_left_button_down;

            let (inside, next_sleep_ms) = evaluate_cursor_hit_with_all_overlays(
                rel_x,
                rel_y,
                rect,
                OverlayHitBoxes {
                    dock: dock_rect,
                    popover: popover_rect,
                    gallery: gallery_rect,
                },
                is_left_button_down,
                drag_started_outside,
            );

            let should_ignore = !inside;
            if should_ignore != currently_ignoring
                && window.set_ignore_cursor_events(should_ignore).is_ok()
            {
                currently_ignoring = should_ignore;
            }

            let has_drag_session = crate::has_active_drag_session();
            let (exit_ms, release_ms) = if !has_drag_session {
                drag_exit_since = None;
                drag_release_since = None;
                (None, None)
            } else if !is_left_button_down {
                drag_exit_since = None;
                let started = drag_release_since.get_or_insert_with(Instant::now);
                let ms = u64::try_from(started.elapsed().as_millis()).unwrap_or(u64::MAX);
                (None, Some(ms))
            } else if !inside {
                drag_release_since = None;
                let started = drag_exit_since.get_or_insert_with(Instant::now);
                let ms = u64::try_from(started.elapsed().as_millis()).unwrap_or(u64::MAX);
                (Some(ms), None)
            } else {
                drag_exit_since = None;
                drag_release_since = None;
                (None, None)
            };

            match decide_drag_fallback(
                has_drag_session,
                inside,
                is_left_button_down,
                exit_ms,
                release_ms,
            ) {
                DragFallbackAction::Exit => {
                    drag_exit_since = None;
                    crate::trigger_drag_exit_fallback(window.app_handle());
                }
                DragFallbackAction::Cancel => {
                    drag_release_since = None;
                    crate::trigger_drag_cancel_fallback(window.app_handle());
                }
                DragFallbackAction::None => {}
            }

            let widgets_paused = crate::is_widgets_paused();
            let check_own_window = !widgets_paused
                && !has_drag_session
                && !inside
                && ((any_button_down && !outside_tracker.prev_button_down)
                    || (!any_button_down
                        && outside_tracker.prev_button_down
                        && outside_tracker.pending_outside_click));
            let same_process_target = if check_own_window {
                unsafe { is_point_on_own_process_window(cursor) }
            } else {
                false
            };

            if outside_tracker.update(OutsideClickSample {
                now: Instant::now(),
                button_down: any_button_down,
                inside,
                same_process_target,
                has_drag_session,
                widgets_paused,
                hidden_for_fullscreen,
            }) {
                let _ = window.emit("system:outside-click", ());
            }

            // Cadenza adattiva: 16ms finché la barra è aperta o con drag attivo in corso
            sleep_ms = if has_drag_session || !widgets_paused {
                16
            } else {
                next_sleep_ms
            };
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn excludes_known_windows_shell_classes_from_fullscreen_detection() {
        for cls in [
            "Progman",
            "WorkerW",
            "Shell_TrayWnd",
            "Shell_SecondaryTrayWnd",
        ] {
            assert!(is_shell_window_class(cls));
        }
        assert!(!is_shell_window_class("Chrome_WidgetWin_1"));
        assert!(!is_shell_window_class("CabinetWClass"));
        assert!(!is_shell_window_class(""));
    }

    #[test]
    fn excludes_shell_overlays_from_topmost_reassertion() {
        for cls in [
            "Shell_TrayWnd",
            "Windows.UI.Core.CoreWindow",
            "XamlExplorerHostIslandWindow",
            "MultitaskingViewFrame",
        ] {
            assert!(is_topmost_reassert_excluded_class(cls));
        }
        assert!(!is_topmost_reassert_excluded_class("Chrome_WidgetWin_1"));
        assert!(!is_topmost_reassert_excluded_class("CabinetWClass"));
    }

    #[test]
    fn distinguishes_maximized_desktop_windows_from_borderless_fullscreen() {
        // Finestra standard massimizzata (Chrome/Edge/Explorer/VS Code con barra titolo/bordo)
        assert!(is_standard_maximized_style(
            WS_MAXIMIZE_BIT | WS_CAPTION.0 | WS_THICKFRAME.0
        ));
        assert!(is_standard_maximized_style(
            WS_MAXIMIZE_BIT | WS_THICKFRAME.0
        ));
        assert!(is_standard_maximized_style(WS_MAXIMIZE_BIT | WS_CAPTION.0));
        // Schermo intero borderless (video/giochi/F11 senza caption né thickframe)
        assert!(!is_standard_maximized_style(0x8000_0000));
        assert!(!is_standard_maximized_style(WS_MAXIMIZE_BIT));
        // Finestra normale non massimizzata
        assert!(!is_standard_maximized_style(WS_CAPTION.0 | WS_THICKFRAME.0));
    }

    #[test]
    fn decides_when_to_reassert_topmost_without_fighting_system_ui() {
        let normal_fg = ForegroundSnapshot {
            hwnd_raw: 100,
            is_excluded_for_topmost: false,
            is_topmost: false,
            is_maximized: false,
            is_fullscreen: false,
        };
        let max_fg = ForegroundSnapshot {
            is_maximized: true,
            ..normal_fg
        };
        let topmost_fg = ForegroundSnapshot {
            is_topmost: true,
            ..max_fg
        };
        let shell_fg = ForegroundSnapshot {
            is_excluded_for_topmost: true,
            ..normal_fg
        };
        let same_tracker = TopmostTracker {
            prev_fg_raw: 100,
            prev_fg_maximized: false,
        };

        // Perdita WS_EX_TOPMOST o uscita da schermo intero -> ri-afferma sempre
        assert!(should_reassert_topmost(
            false,
            false,
            shell_fg,
            same_tracker
        ));
        assert!(should_reassert_topmost(true, true, shell_fg, same_tracker));
        // Passaggio a finestra massimizzata (stesso HWND) -> ri-afferma una volta
        assert!(should_reassert_topmost(true, false, max_fg, same_tracker));
        // Cambio finestra attiva normale -> ri-afferma una volta
        assert!(should_reassert_topmost(
            true,
            false,
            normal_fg,
            TopmostTracker {
                prev_fg_raw: 200,
                prev_fg_maximized: true,
            }
        ));
        // Stessa finestra già tracciata (senza nuova massimizzazione) -> nessuno spam
        assert!(!should_reassert_topmost(
            true,
            false,
            normal_fg,
            same_tracker
        ));
        assert!(!should_reassert_topmost(
            true,
            false,
            max_fg,
            TopmostTracker {
                prev_fg_raw: 100,
                prev_fg_maximized: true,
            }
        ));
        // Non lotta contro finestre topmost altrui o overlay di sistema
        assert!(!should_reassert_topmost(
            true,
            false,
            topmost_fg,
            TopmostTracker::default()
        ));
        assert!(!should_reassert_topmost(
            true,
            false,
            shell_fg,
            TopmostTracker::default()
        ));
    }

    #[test]
    fn detects_monitor_fullscreen_coverage_within_tolerance() {
        let mon = RECT {
            left: 0,
            top: 0,
            right: 1920,
            bottom: 1080,
        };
        assert!(is_rect_covering_monitor(mon, mon, 2));
        assert!(is_rect_covering_monitor(
            RECT {
                left: 2,
                top: 1,
                right: 1918,
                bottom: 1079,
            },
            mon,
            2
        ));
        assert!(!is_rect_covering_monitor(
            RECT {
                left: 0,
                top: 0,
                right: 1920,
                bottom: 1040,
            },
            mon,
            2
        ));
    }

    #[test]
    fn evaluates_tight_hit_box_for_hover_internal_hold_and_external_drag() {
        let bar = LogicalRect {
            x: 200.0,
            y: 0.0,
            width: 400.0,
            height: 36.0,
            ear_width: 0.0,
        };
        // Dentro la barra normale -> hit e polling veloce 16ms
        assert_eq!(
            evaluate_cursor_hit(350.0, 18.0, bar, false, false),
            (true, 16)
        );
        // Sotto la barra oltre il margine stretto -> fuori ma zona alta (16ms)
        assert_eq!(
            evaluate_cursor_hit(350.0, 42.0, bar, false, false),
            (false, 16)
        );
        // Lontano in basso -> fuori e polling ridotto 48ms
        assert_eq!(
            evaluate_cursor_hit(350.0, 300.0, bar, false, false),
            (false, 48)
        );
        // Drag esterno (es. icone desktop adiacenti) -> nessuna espansione a 48/76/112px
        assert_eq!(
            evaluate_cursor_hit(160.0, 90.0, bar, true, true),
            (false, 16)
        );
        assert_eq!(
            evaluate_cursor_hit(350.0, 40.0, bar, true, true),
            (false, 16)
        );
        assert_eq!(
            evaluate_cursor_hit(199.0, 18.0, bar, true, true),
            (false, 16)
        );
        // Drag esterno sopra la barra -> intercettato per consentire il drop
        assert_eq!(
            evaluate_cursor_hit(350.0, 18.0, bar, true, true),
            (true, 16)
        );
        assert_eq!(
            evaluate_cursor_hit(350.0, 38.0, bar, true, true),
            (true, 16)
        );
        // Hold iniziato dentro la barra (slider/riordino) -> tollera piccolo margine
        assert_eq!(
            evaluate_cursor_hit(350.0, 41.0, bar, true, false),
            (true, 16)
        );
        assert_eq!(
            evaluate_cursor_hit(350.0, 45.0, bar, true, false),
            (false, 16)
        );
        // Sopra il margine negativo consentito (-2px hover, -1px drag esterno)
        assert_eq!(
            evaluate_cursor_hit(300.0, -3.0, bar, false, false),
            (false, 16)
        );
        assert_eq!(
            evaluate_cursor_hit(300.0, -2.0, bar, true, true),
            (false, 16)
        );
    }

    #[test]
    fn trims_lower_outer_wings_in_ultra_compact_drag_hit_box() {
        let ultra = LogicalRect {
            x: 390.0,
            y: 0.0,
            width: 180.0,
            height: 26.0,
            ear_width: 12.0,
        };
        // Corpo visibile della pillola [402..558] -> drop consentito ovunque
        assert!(is_point_in_drag_hit_box(480.0, 13.0, ultra));
        assert!(is_point_in_drag_hit_box(402.0, 24.0, ultra));
        assert!(is_point_in_drag_hit_box(558.0, 26.0, ultra));
        // Parte superiore delle ali curve (y <= 13) -> coperta
        assert!(is_point_in_drag_hit_box(394.0, 4.0, ultra));
        assert!(is_point_in_drag_hit_box(566.0, 4.0, ultra));
        // Triangoli trasparenti inferiori sotto le ali (y > 13) -> esclusi
        assert!(!is_point_in_drag_hit_box(394.0, 20.0, ultra));
        assert!(!is_point_in_drag_hit_box(566.0, 20.0, ultra));
        // Subito sotto o oltre la pillola -> escluso
        assert!(!is_point_in_drag_hit_box(480.0, 29.0, ultra));
        assert!(!is_point_in_drag_hit_box(389.0, 4.0, ultra));
        // Valori degeneri -> mai hit
        assert!(!is_point_in_drag_hit_box(f64::NAN, 10.0, ultra));
        let zero_w = LogicalRect {
            width: 0.0,
            ..ultra
        };
        assert!(!is_point_in_drag_hit_box(480.0, 10.0, zero_w));
    }

    #[test]
    fn triggers_drag_exit_or_cancel_fallback_after_grace_window() {
        assert_eq!(
            decide_drag_fallback(false, false, false, Some(500), Some(500)),
            DragFallbackAction::None
        );
        assert_eq!(
            decide_drag_fallback(true, true, true, Some(500), None),
            DragFallbackAction::None
        );
        assert_eq!(
            decide_drag_fallback(true, false, true, Some(79), None),
            DragFallbackAction::None
        );
        assert_eq!(
            decide_drag_fallback(true, false, true, Some(80), None),
            DragFallbackAction::Exit
        );
        assert_eq!(
            decide_drag_fallback(true, true, false, None, Some(179)),
            DragFallbackAction::None
        );
        assert_eq!(
            decide_drag_fallback(true, true, false, None, Some(180)),
            DragFallbackAction::Cancel
        );
        assert_eq!(
            decide_drag_fallback(true, false, false, Some(90), Some(180)),
            DragFallbackAction::Cancel
        );
    }

    #[test]
    fn evaluates_floating_popover_hit_box_without_expanding_external_drag() {
        let bar = LogicalRect {
            x: 396.0,
            y: 0.0,
            width: 168.0,
            height: 148.0,
            ear_width: 0.0,
        };
        let popover = Some(LogicalRect {
            x: 574.0,
            y: 36.0,
            width: 276.0,
            height: 430.0,
            ear_width: 0.0,
        });

        // Hover normale dentro al popover flottante -> intercettato
        assert_eq!(
            evaluate_cursor_hit_with_popover(700.0, 200.0, bar, popover, false, false),
            (true, 16)
        );
        // Spazio vuoto tra pannello e popover (x = 569) -> click-through verso Windows
        assert_eq!(
            evaluate_cursor_hit_with_popover(569.0, 200.0, bar, popover, false, false),
            (false, 16)
        );
        // Slider trascinato dentro il popover (hold iniziato interno) -> piccolo margine
        assert_eq!(
            evaluate_cursor_hit_with_popover(854.0, 200.0, bar, popover, true, false),
            (true, 16)
        );
        // Drag file esterno sopra il popover -> ignorato (solo la barra accetta drop OLE)
        assert_eq!(
            evaluate_cursor_hit_with_popover(700.0, 200.0, bar, popover, true, true),
            (false, 16)
        );
        // Drag file esterno sopra la barra -> intercettato normalmente
        assert_eq!(
            evaluate_cursor_hit_with_popover(480.0, 40.0, bar, popover, true, true),
            (true, 16)
        );
        // Senza popover aperto -> comportamento identico a evaluate_cursor_hit
        assert_eq!(
            evaluate_cursor_hit_with_popover(700.0, 200.0, bar, None, false, false),
            evaluate_cursor_hit(700.0, 200.0, bar, false, false)
        );
    }

    #[test]
    fn evaluates_detached_gallery_hit_box_and_keeps_external_drag_excluded() {
        let bar = LogicalRect {
            x: 280.0,
            y: 0.0,
            width: 800.0,
            height: 258.0,
            ear_width: 0.0,
        };
        let gallery = Some(LogicalRect {
            x: 120.0,
            y: 270.0,
            width: 1120.0,
            height: 300.0,
            ear_width: 0.0,
        });

        // Hover dentro la galleria staccata -> intercettato
        assert_eq!(
            evaluate_cursor_hit_with_overlays(680.0, 400.0, bar, None, gallery, false, false),
            (true, 16)
        );
        // Gap trasparente di 12 px (y = 264) tra pannello e galleria -> click-through a riposo
        assert_eq!(
            evaluate_cursor_hit_with_overlays(680.0, 264.0, bar, None, gallery, false, false),
            (false, 16)
        );
        // Drag file esterno (OLE) sopra la galleria -> ignorato
        assert_eq!(
            evaluate_cursor_hit_with_overlays(680.0, 400.0, bar, None, gallery, true, true),
            (false, 16)
        );
        // Drag interno dal pannello / galleria -> intercettato
        assert_eq!(
            evaluate_cursor_hit_with_overlays(680.0, 400.0, bar, None, gallery, true, false),
            (true, 16)
        );
    }

    #[test]
    fn evaluates_detached_dock_hit_box_including_external_drag() {
        let panel = LogicalRect {
            x: 340.0,
            y: 0.0,
            width: 680.0,
            height: 220.0,
            ear_width: 16.0,
        };
        let dock = Some(LogicalRect {
            x: 420.0,
            y: 232.0,
            width: 520.0,
            height: 40.0,
            ear_width: 0.0,
        });
        let overlays = OverlayHitBoxes {
            dock,
            popover: None,
            gallery: None,
        };

        // Hover dentro la dock staccata -> intercettato
        assert_eq!(
            evaluate_cursor_hit_with_all_overlays(680.0, 250.0, panel, overlays, false, false),
            (true, 16)
        );
        // Gap trasparente di 12 px (y = 226) a riposo -> click-through
        assert_eq!(
            evaluate_cursor_hit_with_all_overlays(680.0, 226.0, panel, overlays, false, false),
            (false, 16)
        );
        // Drag interno sul gap (6px hold pannello + 6px hold dock) -> continuità senza drop
        assert_eq!(
            evaluate_cursor_hit_with_all_overlays(680.0, 226.0, panel, overlays, true, false),
            (true, 16)
        );
        // Drag file esterno (OLE) sopra la dock staccata -> intercettato
        assert_eq!(
            evaluate_cursor_hit_with_all_overlays(680.0, 250.0, panel, overlays, true, true),
            (true, 16)
        );
        // Fuori orizzontalmente dalla dock -> click-through
        assert_eq!(
            evaluate_cursor_hit_with_all_overlays(360.0, 250.0, panel, overlays, false, false),
            (false, 16)
        );
    }

    #[test]
    fn detects_outside_desktop_click_with_guards_and_cooldown() {
        let base = Instant::now();
        let sample =
            |ms: u64, down: bool, inside: bool, same_proc: bool, drag: bool, paused: bool| {
                OutsideClickSample {
                    now: base + Duration::from_millis(ms),
                    button_down: down,
                    inside,
                    same_process_target: same_proc,
                    has_drag_session: drag,
                    widgets_paused: paused,
                    hidden_for_fullscreen: false,
                }
            };

        let mut tr = OutsideClickTracker::default();

        // Click normale sul desktop: press fuori + release fuori -> emette
        assert!(!tr.update(sample(0, true, false, false, false, false)));
        assert!(tr.update(sample(70, false, false, false, false, false)));

        // Cooldown: secondo click ravvicinato entro 350ms ignorato
        assert!(!tr.update(sample(150, true, false, false, false, false)));
        assert!(!tr.update(sample(220, false, false, false, false, false)));

        // Dopo cooldown -> emette nuovamente
        assert!(!tr.update(sample(450, true, false, false, false, false)));
        assert!(tr.update(sample(520, false, false, false, false, false)));

        // Click su finestra dello stesso processo (Impostazioni / Color Picker) -> ignorato
        assert!(!tr.update(sample(1000, true, false, true, false, false)));
        assert!(!tr.update(sample(1080, false, false, true, false, false)));

        // Press iniziato dentro la barra e rilasciato fuori -> ignorato
        assert!(!tr.update(sample(1500, true, true, false, false, false)));
        assert!(!tr.update(sample(1580, false, false, false, false, false)));

        // Press iniziato fuori ma trascinato dentro la barra (drag file OLE) -> ignorato
        assert!(!tr.update(sample(2000, true, false, false, false, false)));
        assert!(!tr.update(sample(2050, true, true, false, true, false)));
        assert!(!tr.update(sample(2120, false, false, false, false, false)));

        // Già in modalità Ultra-compatta -> ignorato
        assert!(!tr.update(sample(2500, true, false, false, false, true)));
        assert!(!tr.update(sample(2580, false, false, false, false, true)));

        // Press fuori ma rilasciato sopra una finestra dello stesso processo -> ignorato
        assert!(!tr.update(sample(3000, true, false, false, false, false)));
        assert!(!tr.update(sample(3060, false, false, true, false, false)));
    }
}
