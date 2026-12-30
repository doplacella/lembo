use std::ffi::c_void;
use std::sync::atomic::{AtomicBool, AtomicI32, AtomicIsize, Ordering};
use windows::Win32::Foundation::{HWND, LPARAM, LRESULT, WPARAM};
use windows::Win32::UI::WindowsAndMessaging::{
    CallWindowProcW, DefWindowProcW, GetWindowLongPtrW, SetWindowLongPtrW, SetWindowPos,
    GWLP_WNDPROC, GWL_EXSTYLE, GWL_STYLE, HWND_TOPMOST, SWP_FRAMECHANGED, SWP_NOACTIVATE,
    SWP_NOCOPYBITS, SWP_NOMOVE, SWP_NOSIZE, SWP_NOZORDER, WINDOWPOS, WM_NCCALCSIZE,
    WM_WINDOWPOSCHANGING, WNDPROC, WS_BORDER, WS_CAPTION, WS_CLIPCHILDREN, WS_CLIPSIBLINGS,
    WS_DLGFRAME, WS_MAXIMIZEBOX, WS_MINIMIZEBOX, WS_POPUP, WS_SYSMENU, WS_THICKFRAME, WS_VISIBLE,
};

static LOCK_ACTIVE: AtomicBool = AtomicBool::new(false);
static LOCKED_X: AtomicI32 = AtomicI32::new(0);
static LOCKED_Y: AtomicI32 = AtomicI32::new(0);
static PREV_WNDPROC: AtomicIsize = AtomicIsize::new(0);
static ALLOW_UNCLIP_CLEAR: AtomicBool = AtomicBool::new(false);
static IN_FRAME_GUARD: AtomicBool = AtomicBool::new(false);
static CLEAR_RETRY_REMAINING: AtomicI32 = AtomicI32::new(0);

const WM_DESTROY_MSG: u32 = 0x0002;
const WM_PAINT_MSG: u32 = 0x000F;
const WM_ERASEBKGND_MSG: u32 = 0x0014;
const WM_SYSCOLORCHANGE_MSG: u32 = 0x0015;
const WM_SHOWWINDOW_MSG: u32 = 0x0018;
const WM_SETTINGCHANGE_MSG: u32 = 0x001A;
const WM_WINDOWPOSCHANGED_MSG: u32 = 0x0047;
const WM_STYLECHANGING_MSG: u32 = 0x007C;
const WM_DISPLAYCHANGE_MSG: u32 = 0x007E;
const DCX_WINDOW_FLAG: u32 = 0x0000_0001;
const DCX_CACHE_FLAG: u32 = 0x0000_0002;
const ROP_BLACKNESS: u32 = 0x0000_0042;
const WM_NCHITTEST_MSG: u32 = 0x0084;
const WM_NCPAINT_MSG: u32 = 0x0085;
const WM_NCACTIVATE_MSG: u32 = 0x0086;
const WM_SYNCPAINT_MSG: u32 = 0x0088;
const WM_NCUAHDRAWCAPTION_MSG: u32 = 0x00AE;
const WM_NCUAHDRAWFRAME_MSG: u32 = 0x00AF;
const WM_TIMER_MSG: u32 = 0x0113;
const WM_DPICHANGED_MSG: u32 = 0x02E0;
const WM_THEMECHANGED_MSG: u32 = 0x031A;
const WM_DWMCOMPOSITIONCHANGED_MSG: u32 = 0x031E;
const WM_DWMNCRENDERINGCHANGED_MSG: u32 = 0x031F;
const WM_DWMCOLORIZATIONCOLORCHANGED_MSG: u32 = 0x0320;
const THEME_CLEAR_TIMER_ID: usize = 0x5744_4901;
const HTCLIENT_VAL: isize = 1;
const WS_EX_TOPMOST_BIT: u32 = 0x0000_0008;
const WS_EX_TOOLWINDOW_BIT: u32 = 0x0000_0080;
const WS_EX_APPWINDOW_BIT: u32 = 0x0004_0000;
const WS_EX_FRAME_MASK: u32 =
    0x0000_0001 | 0x0000_0100 | 0x0000_0200 | 0x0002_0000 | WS_EX_APPWINDOW_BIT;

const DWMWA_NCRENDERING_POLICY: u32 = 2;
const DWMWA_TRANSITIONS_FORCEDISABLED: u32 = 3;
const DWMWA_WINDOW_CORNER_PREFERENCE: u32 = 33;
const DWMWA_BORDER_COLOR: u32 = 34;
const DWMNCRP_DISABLED: i32 = 1;
const DWMWCP_DONOTROUND: i32 = 1;
const DWMWA_COLOR_NONE: u32 = 0xFFFF_FFFE;

#[repr(C)]
struct WinStyleStruct {
    _style_old: u32,
    style_new: u32,
}

#[repr(C)]
struct DwmMargins {
    cx_left_width: i32,
    cx_right_width: i32,
    cy_top_height: i32,
    cy_bottom_height: i32,
}

#[repr(C)]
struct WinRect {
    left: i32,
    top: i32,
    right: i32,
    bottom: i32,
}

#[repr(C)]
struct PaintStruct {
    hdc: *mut c_void,
    _f_erase: i32,
    rc_paint: WinRect,
    _f_restore: i32,
    _f_inc_update: i32,
    _rgb_reserved: [u8; 32],
}

#[link(name = "dwmapi")]
extern "system" {
    fn DwmSetWindowAttribute(
        hwnd: *mut c_void,
        dw_attribute: u32,
        pv_attribute: *const c_void,
        cb_attribute: u32,
    ) -> i32;
    fn DwmExtendFrameIntoClientArea(hwnd: *mut c_void, p_mar_inset: *const DwmMargins) -> i32;
}

#[link(name = "user32")]
extern "system" {
    fn GetDC(hwnd: *mut c_void) -> *mut c_void;
    fn GetDCEx(hwnd: *mut c_void, hrgn_clip: *mut c_void, flags: u32) -> *mut c_void;
    fn ReleaseDC(hwnd: *mut c_void, hdc: *mut c_void) -> i32;
    fn BeginPaint(hwnd: *mut c_void, lp_paint: *mut PaintStruct) -> *mut c_void;
    fn EndPaint(hwnd: *mut c_void, lp_paint: *const PaintStruct) -> i32;
    fn GetWindowRect(hwnd: *mut c_void, lp_rect: *mut WinRect) -> i32;
    fn GetClientRect(hwnd: *mut c_void, lp_rect: *mut WinRect) -> i32;
    fn SetTimer(
        hwnd: *mut c_void,
        n_id_event: usize,
        u_elapse: u32,
        lp_timer_func: *const c_void,
    ) -> usize;
    fn KillTimer(hwnd: *mut c_void, u_id_event: usize) -> i32;
}

#[link(name = "gdi32")]
extern "system" {
    fn PatBlt(hdc: *mut c_void, x: i32, y: i32, w: i32, h: i32, rop: u32) -> i32;
    fn GdiFlush() -> i32;
}

fn frame_strip_style_mask() -> u32 {
    (WS_CAPTION
        | WS_THICKFRAME
        | WS_MINIMIZEBOX
        | WS_MAXIMIZEBOX
        | WS_SYSMENU
        | WS_BORDER
        | WS_DLGFRAME)
        .0
}

unsafe fn disable_dwm_nc_rendering(hwnd: HWND) {
    let nc_disabled: i32 = DWMNCRP_DISABLED;
    let _ = DwmSetWindowAttribute(
        hwnd.0,
        DWMWA_NCRENDERING_POLICY,
        (&nc_disabled as *const i32).cast(),
        std::mem::size_of::<i32>() as u32,
    );
    let no_transitions: i32 = 1;
    let _ = DwmSetWindowAttribute(
        hwnd.0,
        DWMWA_TRANSITIONS_FORCEDISABLED,
        (&no_transitions as *const i32).cast(),
        std::mem::size_of::<i32>() as u32,
    );
    let no_round: i32 = DWMWCP_DONOTROUND;
    let _ = DwmSetWindowAttribute(
        hwnd.0,
        DWMWA_WINDOW_CORNER_PREFERENCE,
        (&no_round as *const i32).cast(),
        std::mem::size_of::<i32>() as u32,
    );
    let no_border: u32 = DWMWA_COLOR_NONE;
    let _ = DwmSetWindowAttribute(
        hwnd.0,
        DWMWA_BORDER_COLOR,
        (&no_border as *const u32).cast(),
        std::mem::size_of::<u32>() as u32,
    );
    // Garantisce che alpha=0 (0x00000000 scritto da PatBlt BLACKNESS) sia trasparente sotto DWM
    let glass_margins = DwmMargins {
        cx_left_width: -1,
        cx_right_width: -1,
        cy_top_height: -1,
        cy_bottom_height: -1,
    };
    let _ = DwmExtendFrameIntoClientArea(hwnd.0, &glass_margins);
}

/// Azzera l'intero bitmap di ridirezione GDI fisico di `Tauri Window` (es. `2160×1260` a DPI 225%)
/// rimuovendo la banda bianca `SM_CYCAPTION` lasciata da Win32 sotto `WRY_WEBVIEW`.
unsafe fn clear_main_redirection_bitmap(hwnd: HWND, min_w: i32, min_h: i32) {
    let mut rc = WinRect {
        left: 0,
        top: 0,
        right: 0,
        bottom: 0,
    };
    let (w, h) = if GetWindowRect(hwnd.0, &mut rc) != 0 {
        (
            (rc.right - rc.left).max(min_w).max(0),
            (rc.bottom - rc.top).max(min_h).max(0),
        )
    } else {
        (min_w.max(0), min_h.max(0))
    };
    if w <= 0 || h <= 0 {
        return;
    }

    let orig_style = GetWindowLongPtrW(hwnd, GWL_STYLE) as u32;
    let had_clip_children = (orig_style & WS_CLIPCHILDREN.0) != 0;
    if had_clip_children {
        ALLOW_UNCLIP_CLEAR.store(true, Ordering::SeqCst);
        let _ = SetWindowLongPtrW(hwnd, GWL_STYLE, (orig_style & !WS_CLIPCHILDREN.0) as isize);
    }

    let win_dc = GetDCEx(
        hwnd.0,
        std::ptr::null_mut(),
        DCX_WINDOW_FLAG | DCX_CACHE_FLAG,
    );
    if !win_dc.is_null() {
        let _ = PatBlt(win_dc, 0, 0, w, h, ROP_BLACKNESS);
        let _ = ReleaseDC(hwnd.0, win_dc);
    }
    let cli_dc = GetDC(hwnd.0);
    if !cli_dc.is_null() {
        let _ = PatBlt(cli_dc, 0, 0, w, h, ROP_BLACKNESS);
        let _ = ReleaseDC(hwnd.0, cli_dc);
    }
    let _ = GdiFlush();

    if had_clip_children {
        let _ = SetWindowLongPtrW(hwnd, GWL_STYLE, orig_style as isize);
        ALLOW_UNCLIP_CLEAR.store(false, Ordering::SeqCst);
    }
}

fn is_dwm_immediate_msg(msg: u32) -> bool {
    msg == WM_DWMCOMPOSITIONCHANGED_MSG || msg == WM_DWMNCRENDERINGCHANGED_MSG
}

fn is_theme_or_frame_refresh_msg(msg: u32) -> bool {
    matches!(
        msg,
        WM_SYSCOLORCHANGE_MSG
            | WM_SETTINGCHANGE_MSG
            | WM_DISPLAYCHANGE_MSG
            | WM_DPICHANGED_MSG
            | WM_THEMECHANGED_MSG
            | WM_DWMCOLORIZATIONCOLORCHANGED_MSG
    )
}

pub(crate) unsafe fn enforce_frameless_and_clear(hwnd: HWND, min_w: i32, min_h: i32) {
    if hwnd.0.is_null() {
        return;
    }
    if IN_FRAME_GUARD.swap(true, Ordering::SeqCst) {
        return;
    }
    disable_dwm_nc_rendering(hwnd);
    clear_main_redirection_bitmap(hwnd, min_w, min_h);
    IN_FRAME_GUARD.store(false, Ordering::SeqCst);
}

pub(crate) unsafe fn schedule_deferred_frame_clear(hwnd: HWND) {
    if hwnd.0.is_null() {
        return;
    }
    CLEAR_RETRY_REMAINING.store(1, Ordering::SeqCst);
    let _ = SetTimer(hwnd.0, THEME_CLEAR_TIMER_ID, 50, std::ptr::null());
}

unsafe extern "system" fn top_dock_wndproc(
    hwnd: HWND,
    msg: u32,
    wparam: WPARAM,
    lparam: LPARAM,
) -> LRESULT {
    if msg == WM_DESTROY_MSG {
        let _ = KillTimer(hwnd.0, THEME_CLEAR_TIMER_ID);
    }

    if msg == WM_TIMER_MSG && wparam.0 == THEME_CLEAR_TIMER_ID {
        enforce_frameless_and_clear(hwnd, 0, 0);
        if CLEAR_RETRY_REMAINING.load(Ordering::SeqCst) > 0 {
            CLEAR_RETRY_REMAINING.store(0, Ordering::SeqCst);
            let _ = SetTimer(hwnd.0, THEME_CLEAR_TIMER_ID, 200, std::ptr::null());
        } else {
            let _ = KillTimer(hwnd.0, THEME_CLEAR_TIMER_ID);
        }
        return LRESULT(0);
    }

    if msg == WM_NCCALCSIZE {
        return LRESULT(0);
    }

    // Impedisce a tao/Windows di reintrodurre bit di barra titolo o bordo su GWL_STYLE/GWL_EXSTYLE
    if msg == WM_STYLECHANGING_MSG {
        let style_ptr = lparam.0 as *mut WinStyleStruct;
        if !style_ptr.is_null() {
            let idx = wparam.0 as i32;
            if idx == GWL_STYLE.0 {
                let vis = (*style_ptr).style_new & WS_VISIBLE.0;
                let base_flags = if ALLOW_UNCLIP_CLEAR.load(Ordering::SeqCst) {
                    (WS_POPUP | WS_CLIPSIBLINGS).0
                } else {
                    (WS_POPUP | WS_CLIPCHILDREN | WS_CLIPSIBLINGS).0
                };
                (*style_ptr).style_new =
                    ((*style_ptr).style_new & !frame_strip_style_mask()) | base_flags | vis;
            } else if idx == GWL_EXSTYLE.0 {
                (*style_ptr).style_new = ((*style_ptr).style_new & !WS_EX_FRAME_MASK)
                    | WS_EX_TOOLWINDOW_BIT
                    | WS_EX_TOPMOST_BIT;
            }
        }
        return LRESULT(0);
    }

    // Blocca messaggi non-client e UxTheme (inclusi 0x00AE/0x00AF che aggirano WM_NCPAINT)
    if msg == WM_NCACTIVATE_MSG {
        return LRESULT(1);
    }
    if msg == WM_NCPAINT_MSG || msg == WM_NCUAHDRAWCAPTION_MSG || msg == WM_NCUAHDRAWFRAME_MSG {
        return LRESULT(0);
    }
    if msg == WM_SYNCPAINT_MSG {
        enforce_frameless_and_clear(hwnd, 0, 0);
        return LRESULT(0);
    }
    if msg == WM_NCHITTEST_MSG {
        return LRESULT(HTCLIENT_VAL);
    }
    if msg == WM_ERASEBKGND_MSG {
        if wparam.0 != 0 {
            let mut rc = WinRect {
                left: 0,
                top: 0,
                right: 0,
                bottom: 0,
            };
            if GetClientRect(hwnd.0, &mut rc) != 0 {
                let w = (rc.right - rc.left).max(0);
                let h = (rc.bottom - rc.top).max(0);
                if w > 0 && h > 0 {
                    let _ = PatBlt(wparam.0 as *mut c_void, 0, 0, w, h, ROP_BLACKNESS);
                }
            }
        }
        return LRESULT(1);
    }
    if msg == WM_PAINT_MSG {
        let mut ps = PaintStruct {
            hdc: std::ptr::null_mut(),
            _f_erase: 0,
            rc_paint: WinRect {
                left: 0,
                top: 0,
                right: 0,
                bottom: 0,
            },
            _f_restore: 0,
            _f_inc_update: 0,
            _rgb_reserved: [0; 32],
        };
        let hdc = BeginPaint(hwnd.0, &mut ps);
        let mut painted = false;
        if !hdc.is_null() {
            let w = (ps.rc_paint.right - ps.rc_paint.left).max(0);
            let h = (ps.rc_paint.bottom - ps.rc_paint.top).max(0);
            if w > 0 && h > 0 {
                let _ = PatBlt(hdc, ps.rc_paint.left, ps.rc_paint.top, w, h, ROP_BLACKNESS);
                painted = true;
            }
        }
        let _ = EndPaint(hwnd.0, &ps);
        if painted && !IN_FRAME_GUARD.swap(true, Ordering::SeqCst) {
            clear_main_redirection_bitmap(hwnd, 0, 0);
            IN_FRAME_GUARD.store(false, Ordering::SeqCst);
        }
        return LRESULT(0);
    }
    if is_dwm_immediate_msg(msg) {
        enforce_frameless_and_clear(hwnd, 0, 0);
        schedule_deferred_frame_clear(hwnd);
        return LRESULT(0);
    }

    if msg == WM_WINDOWPOSCHANGING && LOCK_ACTIVE.load(Ordering::SeqCst) {
        let wp = lparam.0 as *mut WINDOWPOS;
        if !wp.is_null() {
            (*wp).x = LOCKED_X.load(Ordering::SeqCst);
            (*wp).y = LOCKED_Y.load(Ordering::SeqCst);
            (*wp).flags &= !SWP_NOMOVE;
            if ((*wp).flags.0 & SWP_NOZORDER.0) == 0 {
                (*wp).hwndInsertAfter = HWND_TOPMOST;
            }
        }
    }

    let prev = PREV_WNDPROC.load(Ordering::SeqCst);
    let result = if prev != 0 {
        let proc: WNDPROC = std::mem::transmute(prev);
        CallWindowProcW(proc, hwnd, msg, wparam, lparam)
    } else {
        DefWindowProcW(hwnd, msg, wparam, lparam)
    };

    let frame_changed_pos = msg == WM_WINDOWPOSCHANGED_MSG && {
        let wp = lparam.0 as *const WINDOWPOS;
        !wp.is_null() && ((*wp).flags.0 & SWP_FRAMECHANGED.0) != 0
    };
    if (msg == WM_SHOWWINDOW_MSG && wparam.0 != 0)
        || is_theme_or_frame_refresh_msg(msg)
        || frame_changed_pos
    {
        enforce_frameless_and_clear(hwnd, 0, 0);
        schedule_deferred_frame_clear(hwnd);
    }

    result
}

pub(crate) fn install_top_dock_hook(hwnd_raw: isize) {
    if hwnd_raw == 0 {
        return;
    }
    let hwnd = HWND(hwnd_raw as *mut c_void);
    unsafe {
        let current_style = GetWindowLongPtrW(hwnd, GWL_STYLE) as u32;
        let current_visible = current_style & WS_VISIBLE.0;
        let new_style = (current_style & !frame_strip_style_mask())
            | (WS_POPUP | WS_CLIPCHILDREN | WS_CLIPSIBLINGS).0
            | current_visible;

        let current_ex = GetWindowLongPtrW(hwnd, GWL_EXSTYLE) as u32;
        let new_ex = (current_ex & !WS_EX_FRAME_MASK) | WS_EX_TOOLWINDOW_BIT | WS_EX_TOPMOST_BIT;

        let mut frame_dirty = false;
        if new_style != current_style {
            SetWindowLongPtrW(hwnd, GWL_STYLE, new_style as isize);
            frame_dirty = true;
        }
        if new_ex != current_ex {
            SetWindowLongPtrW(hwnd, GWL_EXSTYLE, new_ex as isize);
            frame_dirty = true;
        }

        if PREV_WNDPROC.load(Ordering::SeqCst) == 0 {
            let prev =
                SetWindowLongPtrW(hwnd, GWLP_WNDPROC, top_dock_wndproc as *const () as isize);
            PREV_WNDPROC.store(prev, Ordering::SeqCst);
            frame_dirty = true;
        }

        if frame_dirty {
            disable_dwm_nc_rendering(hwnd);
            let _ = SetWindowPos(
                hwnd,
                HWND_TOPMOST,
                0,
                0,
                0,
                0,
                SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE | SWP_FRAMECHANGED | SWP_NOCOPYBITS,
            );
            enforce_frameless_and_clear(hwnd, 0, 0);
            schedule_deferred_frame_clear(hwnd);
        }
    }
}

pub(crate) fn lock_window_position(x: i32, y: i32) {
    LOCKED_X.store(x, Ordering::SeqCst);
    LOCKED_Y.store(y, Ordering::SeqCst);
    LOCK_ACTIVE.store(true, Ordering::SeqCst);
}

pub(crate) fn unlock_window_position() {
    LOCK_ACTIVE.store(false, Ordering::SeqCst);
}

#[cfg(test)]
mod tests {
    #[test]
    fn classifies_theme_and_dwm_refresh_messages_accurately() {
        use super::{is_dwm_immediate_msg, is_theme_or_frame_refresh_msg};

        assert!(is_dwm_immediate_msg(0x031E));
        assert!(is_dwm_immediate_msg(0x031F));
        assert!(!is_dwm_immediate_msg(0x031A));

        for msg in [0x0015, 0x001A, 0x007E, 0x02E0, 0x031A, 0x0320] {
            assert!(
                is_theme_or_frame_refresh_msg(msg),
                "expected refresh msg 0x{msg:X}"
            );
        }
        assert!(!is_theme_or_frame_refresh_msg(0x000F));
        assert!(!is_theme_or_frame_refresh_msg(0x0084));
        assert!(!is_theme_or_frame_refresh_msg(0x0113));
    }
}
