use serde::Serialize;

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct PickedColorPayload {
    pub hex: String,
    pub r: u8,
    pub g: u8,
    pub b: u8,
    pub screen_x: i32,
    pub screen_y: i32,
}

#[allow(dead_code)]
const LOUPE_GRID_SIZE: i32 = 11;
#[allow(dead_code)]
const LOUPE_HALF: i32 = LOUPE_GRID_SIZE / 2;
#[allow(dead_code)]
const LOUPE_CELL_COUNT: usize = (LOUPE_GRID_SIZE * LOUPE_GRID_SIZE) as usize;
#[allow(dead_code)]
const FALLBACK_BGRA_PIXEL: u32 = 0x0018_181B;

#[allow(dead_code)]
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
struct LoupeMetrics {
    cell_px: i32,
    grid_px: i32,
    pad_px: i32,
    footer_h: i32,
    loupe_w: i32,
    loupe_h: i32,
    grid_x: i32,
    grid_y: i32,
    swatch_px: i32,
    offset_px: i32,
    corner_d: i32,
    border_px: i32,
    bold_font_px: i32,
    small_font_px: i32,
}

#[allow(dead_code)]
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
struct PixelBounds {
    left: i32,
    top: i32,
    right: i32,
    bottom: i32,
}

#[allow(dead_code)]
fn format_hex_rgb(r: u8, g: u8, b: u8) -> String {
    format!("#{r:02X}{g:02X}{b:02X}")
}

#[allow(dead_code)]
fn bgra_pixel_to_rgb(pixel: u32) -> (u8, u8, u8) {
    let r = ((pixel >> 16) & 0xFF) as u8;
    let g = ((pixel >> 8) & 0xFF) as u8;
    let b = (pixel & 0xFF) as u8;
    (r, g, b)
}

#[allow(dead_code)]
fn rgb_to_bgra(r: u8, g: u8, b: u8) -> u32 {
    ((r as u32) << 16) | ((g as u32) << 8) | (b as u32)
}

#[allow(dead_code)]
fn rgb_to_colorref(r: u8, g: u8, b: u8) -> u32 {
    ((b as u32) << 16) | ((g as u32) << 8) | (r as u32)
}

#[allow(dead_code)]
fn is_light_rgb(r: u8, g: u8, b: u8) -> bool {
    let luma = (u32::from(r) * 299 + u32::from(g) * 587 + u32::from(b) * 114) / 1000;
    luma >= 145
}

#[allow(dead_code)]
fn compute_loupe_metrics(dpi: u32) -> LoupeMetrics {
    let safe_dpi = if dpi == 0 { 96 } else { dpi.clamp(72, 384) };
    let scale = (safe_dpi as f64) / 96.0;
    let cell_px = (13.0 * scale).round().clamp(11.0, 28.0) as i32;
    let grid_px = cell_px * LOUPE_GRID_SIZE;
    let pad_px = (8.0 * scale).round().clamp(6.0, 20.0) as i32;
    let footer_h = (44.0 * scale).round().clamp(38.0, 108.0) as i32;
    let min_w = (176.0 * scale).round() as i32;
    let loupe_w = min_w.max(grid_px + pad_px * 2);
    let loupe_h = grid_px + pad_px * 3 + footer_h;
    let grid_x = (loupe_w - grid_px) / 2;
    let grid_y = pad_px;
    let swatch_px = (30.0 * scale).round().clamp(24.0, 72.0) as i32;
    let offset_px = (18.0 * scale).round().clamp(14.0, 44.0) as i32;
    let corner_d = (18.0 * scale).round().clamp(12.0, 40.0) as i32;
    let border_px = if scale >= 1.75 { 2 } else { 1 };
    let bold_font_px = (13.0 * scale).round().clamp(12.0, 30.0) as i32;
    let small_font_px = (10.5 * scale).round().clamp(10.0, 24.0) as i32;
    LoupeMetrics {
        cell_px,
        grid_px,
        pad_px,
        footer_h,
        loupe_w,
        loupe_h,
        grid_x,
        grid_y,
        swatch_px,
        offset_px,
        corner_d,
        border_px,
        bold_font_px,
        small_font_px,
    }
}

#[allow(dead_code)]
fn compute_loupe_position(
    cursor_x: i32,
    cursor_y: i32,
    loupe_w: i32,
    loupe_h: i32,
    offset_px: i32,
    mon: PixelBounds,
    virt: PixelBounds,
) -> (i32, i32) {
    let mut lx = cursor_x.saturating_add(offset_px);
    if lx.saturating_add(loupe_w) > mon.right {
        lx = cursor_x.saturating_sub(offset_px).saturating_sub(loupe_w);
    }
    let mut ly = cursor_y.saturating_add(offset_px);
    if ly.saturating_add(loupe_h) > mon.bottom {
        ly = cursor_y.saturating_sub(offset_px).saturating_sub(loupe_h);
    }
    let max_x = virt.right.saturating_sub(loupe_w).max(virt.left);
    let max_y = virt.bottom.saturating_sub(loupe_h).max(virt.top);
    (lx.clamp(virt.left, max_x), ly.clamp(virt.top, max_y))
}

#[allow(dead_code)]
fn sample_grid_from_bgra(
    pixels: &[u32],
    width: i32,
    height: i32,
    rel_x: i32,
    rel_y: i32,
) -> [u32; LOUPE_CELL_COUNT] {
    let mut grid = [FALLBACK_BGRA_PIXEL; LOUPE_CELL_COUNT];
    if width <= 0 || height <= 0 {
        return grid;
    }
    let w_usize = width as usize;
    for dy in -LOUPE_HALF..=LOUPE_HALF {
        let sy = rel_y.saturating_add(dy);
        if sy < 0 || sy >= height {
            continue;
        }
        let row_offset = (sy as usize).saturating_mul(w_usize);
        for dx in -LOUPE_HALF..=LOUPE_HALF {
            let sx = rel_x.saturating_add(dx);
            if sx < 0 || sx >= width {
                continue;
            }
            let src_idx = row_offset.saturating_add(sx as usize);
            let dst_idx = ((dy + LOUPE_HALF) * LOUPE_GRID_SIZE + (dx + LOUPE_HALF)) as usize;
            if let Some(&px) = pixels.get(src_idx) {
                grid[dst_idx] = px & 0x00FF_FFFF;
            }
        }
    }
    grid
}

#[cfg(windows)]
mod win {
    use super::{
        bgra_pixel_to_rgb, compute_loupe_metrics, compute_loupe_position, format_hex_rgb,
        is_light_rgb, rgb_to_bgra, rgb_to_colorref, sample_grid_from_bgra, LoupeMetrics,
        PickedColorPayload, PixelBounds, LOUPE_CELL_COUNT, LOUPE_GRID_SIZE, LOUPE_HALF,
    };
    use std::cell::RefCell;
    use std::ffi::c_void;
    use std::ptr;
    use std::sync::atomic::{AtomicBool, AtomicIsize, Ordering};
    use windows::Win32::Foundation::POINT;
    use windows::Win32::Graphics::Gdi::{
        GetMonitorInfoW, MonitorFromPoint, MONITORINFO, MONITOR_DEFAULTTONEAREST,
    };
    use windows::Win32::UI::WindowsAndMessaging::GetCursorPos;

    const MAX_CAPTURE_BYTES: usize = 256 * 1024 * 1024;
    const SM_XVIRTUALSCREEN: i32 = 76;
    const SM_YVIRTUALSCREEN: i32 = 77;
    const SM_CXVIRTUALSCREEN: i32 = 78;
    const SM_CYVIRTUALSCREEN: i32 = 79;
    const SRCCOPY: u32 = 0x00CC_0020;
    const CAPTUREBLT: u32 = 0x4000_0000;
    const DIB_RGB_COLORS: u32 = 0;
    const BI_RGB: u32 = 0;
    const LOGPIXELSX: i32 = 88;
    const TRANSPARENT_BK: i32 = 1;

    const WS_POPUP: u32 = 0x8000_0000;
    const WS_EX_TOPMOST: u32 = 0x0000_0008;
    const WS_EX_TRANSPARENT: u32 = 0x0000_0020;
    const WS_EX_TOOLWINDOW: u32 = 0x0000_0080;
    const WS_EX_NOACTIVATE: u32 = 0x0800_0000;

    const SW_SHOW: i32 = 5;
    const SWP_NOSIZE: u32 = 0x0001;
    const SWP_NOACTIVATE: u32 = 0x0010;
    const SWP_SHOWWINDOW: u32 = 0x0040;
    const HWND_TOPMOST: isize = -1;
    const IDC_CROSS: usize = 32515;

    const WM_CLOSE_MSG: u32 = 0x0010;
    const WM_PAINT_MSG: u32 = 0x000F;
    const WM_ERASEBKGND_MSG: u32 = 0x0014;
    const WM_SETCURSOR_MSG: u32 = 0x0020;
    const WM_KEYDOWN_MSG: u32 = 0x0100;
    const WM_MOUSEMOVE_MSG: u32 = 0x0200;
    const WM_LBUTTONDOWN_MSG: u32 = 0x0201;
    const WM_RBUTTONDOWN_MSG: u32 = 0x0204;
    const WM_MBUTTONDOWN_MSG: u32 = 0x0207;
    const WM_DPICHANGED_MSG: u32 = 0x02E0;

    const VK_RETURN: usize = 0x0D;
    const VK_ESCAPE: usize = 0x1B;
    const VK_SPACE: usize = 0x20;
    const VK_LEFT: usize = 0x25;
    const VK_UP: usize = 0x26;
    const VK_RIGHT: usize = 0x27;
    const VK_DOWN: usize = 0x28;

    const FW_NORMAL: i32 = 400;
    const FW_BOLD: i32 = 700;
    const DEFAULT_CHARSET: u32 = 1;
    const CLEARTYPE_QUALITY: u32 = 5;

    static PICKER_ACTIVE: AtomicBool = AtomicBool::new(false);
    static ACTIVE_CATCHER_HWND: AtomicIsize = AtomicIsize::new(0);

    type WndProc = unsafe extern "system" fn(*mut c_void, u32, usize, isize) -> isize;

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

    #[repr(C)]
    struct BitmapInfoHeader {
        bi_size: u32,
        bi_width: i32,
        bi_height: i32,
        bi_planes: u16,
        bi_bit_count: u16,
        bi_compression: u32,
        bi_size_image: u32,
        bi_x_pels_per_meter: i32,
        bi_y_pels_per_meter: i32,
        bi_clr_used: u32,
        bi_clr_important: u32,
    }

    #[repr(C)]
    struct BitmapInfo {
        bmi_header: BitmapInfoHeader,
        bmi_colors: [u32; 1],
    }

    #[repr(C)]
    struct WndClassW {
        style: u32,
        lpfn_wnd_proc: Option<WndProc>,
        cb_cls_extra: i32,
        cb_wnd_extra: i32,
        h_instance: *mut c_void,
        h_icon: *mut c_void,
        h_cursor: *mut c_void,
        hbr_background: *mut c_void,
        lpsz_menu_name: *const u16,
        lpsz_class_name: *const u16,
    }

    #[repr(C)]
    struct WinMsg {
        hwnd: *mut c_void,
        message: u32,
        w_param: usize,
        l_param: isize,
        time: u32,
        pt: POINT,
    }

    #[link(name = "kernel32")]
    extern "system" {
        fn GetModuleHandleW(lp_module_name: *const u16) -> *mut c_void;
    }

    #[link(name = "user32")]
    extern "system" {
        fn GetSystemMetrics(n_index: i32) -> i32;
        fn GetDC(hwnd: *mut c_void) -> *mut c_void;
        fn ReleaseDC(hwnd: *mut c_void, hdc: *mut c_void) -> i32;
        fn RegisterClassW(lp_wnd_class: *const WndClassW) -> u16;
        fn CreateWindowExW(
            dw_ex_style: u32,
            lp_class_name: *const u16,
            lp_window_name: *const u16,
            dw_style: u32,
            x: i32,
            y: i32,
            n_width: i32,
            n_height: i32,
            h_wnd_parent: *mut c_void,
            h_menu: *mut c_void,
            h_instance: *mut c_void,
            lp_param: *mut c_void,
        ) -> *mut c_void;
        fn DestroyWindow(hwnd: *mut c_void) -> i32;
        fn ShowWindow(hwnd: *mut c_void, n_cmd_show: i32) -> i32;
        fn SetWindowPos(
            hwnd: *mut c_void,
            h_wnd_insert_after: *mut c_void,
            x: i32,
            y: i32,
            cx: i32,
            cy: i32,
            u_flags: u32,
        ) -> i32;
        fn SetForegroundWindow(hwnd: *mut c_void) -> i32;
        fn SetFocus(hwnd: *mut c_void) -> *mut c_void;
        fn LoadCursorW(h_instance: *mut c_void, lp_cursor_name: *const u16) -> *mut c_void;
        fn SetCursor(h_cursor: *mut c_void) -> *mut c_void;
        fn SetCursorPos(x: i32, y: i32) -> i32;
        fn BeginPaint(hwnd: *mut c_void, lp_paint: *mut PaintStruct) -> *mut c_void;
        fn EndPaint(hwnd: *mut c_void, lp_paint: *const PaintStruct) -> i32;
        fn DefWindowProcW(hwnd: *mut c_void, msg: u32, wparam: usize, lparam: isize) -> isize;
        fn GetMessageW(
            lp_msg: *mut WinMsg,
            hwnd: *mut c_void,
            w_msg_filter_min: u32,
            w_msg_filter_max: u32,
        ) -> i32;
        fn TranslateMessage(lp_msg: *const WinMsg) -> i32;
        fn DispatchMessageW(lp_msg: *const WinMsg) -> isize;
        fn PostQuitMessage(n_exit_code: i32);
        fn PostMessageW(hwnd: *mut c_void, msg: u32, wparam: usize, lparam: isize) -> i32;
        fn SetWindowRgn(hwnd: *mut c_void, hrgn: *mut c_void, b_redraw: i32) -> i32;
    }

    #[link(name = "gdi32")]
    extern "system" {
        fn CreateCompatibleDC(hdc: *mut c_void) -> *mut c_void;
        fn DeleteDC(hdc: *mut c_void) -> i32;
        fn SelectObject(hdc: *mut c_void, h: *mut c_void) -> *mut c_void;
        fn DeleteObject(ho: *mut c_void) -> i32;
        fn CreateDIBSection(
            hdc: *mut c_void,
            lpbmi: *const BitmapInfo,
            usage: u32,
            ppv_bits: *mut *mut c_void,
            h_section: *mut c_void,
            offset: u32,
        ) -> *mut c_void;
        fn BitBlt(
            hdc: *mut c_void,
            x: i32,
            y: i32,
            cx: i32,
            cy: i32,
            hdc_src: *mut c_void,
            x1: i32,
            y1: i32,
            rop: u32,
        ) -> i32;
        fn GetDeviceCaps(hdc: *mut c_void, index: i32) -> i32;
        fn GdiFlush() -> i32;
        fn CreateRoundRectRgn(x1: i32, y1: i32, x2: i32, y2: i32, w: i32, h: i32) -> *mut c_void;
        fn CreateFontW(
            c_height: i32,
            c_width: i32,
            c_escapement: i32,
            c_orientation: i32,
            c_weight: i32,
            b_italic: u32,
            b_underline: u32,
            b_strike_out: u32,
            i_char_set: u32,
            i_out_precision: u32,
            i_clip_precision: u32,
            i_quality: u32,
            i_pitch_and_family: u32,
            psz_face_name: *const u16,
        ) -> *mut c_void;
        fn SetBkMode(hdc: *mut c_void, mode: i32) -> i32;
        fn SetTextColor(hdc: *mut c_void, color: u32) -> u32;
        fn TextOutW(hdc: *mut c_void, x: i32, y: i32, lp_string: *const u16, c: i32) -> i32;
    }

    struct PickerActiveGuard;

    impl Drop for PickerActiveGuard {
        fn drop(&mut self) {
            ACTIVE_CATCHER_HWND.store(0, Ordering::SeqCst);
            PICKER_ACTIVE.store(false, Ordering::SeqCst);
        }
    }

    struct DibBuffer {
        dc: *mut c_void,
        bitmap: *mut c_void,
        old_obj: *mut c_void,
        bits: *mut u32,
        width: i32,
        height: i32,
    }

    impl DibBuffer {
        unsafe fn new(screen_dc: *mut c_void, width: i32, height: i32) -> Result<Self, String> {
            if width <= 0 || height <= 0 {
                return Err("Dimensioni superficie cattura non valide.".to_string());
            }
            let byte_len = (width as usize)
                .checked_mul(height as usize)
                .and_then(|px| px.checked_mul(4))
                .ok_or_else(|| "Dimensioni schermo fuori intervallo.".to_string())?;
            if byte_len > MAX_CAPTURE_BYTES {
                return Err("Risoluzione desktop virtuale troppo elevata.".to_string());
            }
            let dc = CreateCompatibleDC(screen_dc);
            if dc.is_null() {
                return Err("CreateCompatibleDC fallito.".to_string());
            }
            let bmi = BitmapInfo {
                bmi_header: BitmapInfoHeader {
                    bi_size: std::mem::size_of::<BitmapInfoHeader>() as u32,
                    bi_width: width,
                    bi_height: -height, // top-down
                    bi_planes: 1,
                    bi_bit_count: 32,
                    bi_compression: BI_RGB,
                    bi_size_image: 0,
                    bi_x_pels_per_meter: 0,
                    bi_y_pels_per_meter: 0,
                    bi_clr_used: 0,
                    bi_clr_important: 0,
                },
                bmi_colors: [0],
            };
            let mut raw_bits: *mut c_void = ptr::null_mut();
            let bitmap =
                CreateDIBSection(dc, &bmi, DIB_RGB_COLORS, &mut raw_bits, ptr::null_mut(), 0);
            if bitmap.is_null() || raw_bits.is_null() {
                let _ = DeleteDC(dc);
                return Err("CreateDIBSection fallito.".to_string());
            }
            let old_obj = SelectObject(dc, bitmap);
            Ok(Self {
                dc,
                bitmap,
                old_obj,
                bits: raw_bits.cast::<u32>(),
                width,
                height,
            })
        }

        unsafe fn as_slice(&self) -> &[u32] {
            std::slice::from_raw_parts(self.bits, (self.width as usize) * (self.height as usize))
        }

        unsafe fn as_mut_slice(&mut self) -> &mut [u32] {
            std::slice::from_raw_parts_mut(
                self.bits,
                (self.width as usize) * (self.height as usize),
            )
        }
    }

    impl Drop for DibBuffer {
        fn drop(&mut self) {
            unsafe {
                if !self.dc.is_null() {
                    if !self.old_obj.is_null() {
                        let _ = SelectObject(self.dc, self.old_obj);
                    }
                    if !self.bitmap.is_null() {
                        let _ = DeleteObject(self.bitmap);
                    }
                    let _ = DeleteDC(self.dc);
                }
            }
        }
    }

    struct PickerContext {
        snap: DibBuffer,
        loupe_buf: DibBuffer,
        bold_font: *mut c_void,
        small_font: *mut c_void,
        cross_cursor: *mut c_void,
        catcher_hwnd: *mut c_void,
        loupe_hwnd: *mut c_void,
        virt: PixelBounds,
        metrics: LoupeMetrics,
        last_x: i32,
        last_y: i32,
        result: Option<PickedColorPayload>,
    }

    impl Drop for PickerContext {
        fn drop(&mut self) {
            unsafe {
                if !self.loupe_hwnd.is_null() {
                    let _ = DestroyWindow(self.loupe_hwnd);
                    self.loupe_hwnd = ptr::null_mut();
                }
                if !self.catcher_hwnd.is_null() {
                    let _ = DestroyWindow(self.catcher_hwnd);
                    self.catcher_hwnd = ptr::null_mut();
                }
                if !self.bold_font.is_null() {
                    let _ = DeleteObject(self.bold_font);
                    self.bold_font = ptr::null_mut();
                }
                if !self.small_font.is_null() {
                    let _ = DeleteObject(self.small_font);
                    self.small_font = ptr::null_mut();
                }
            }
        }
    }

    thread_local! {
        static PICKER_CTX: RefCell<Option<PickerContext>> = const { RefCell::new(None) };
    }

    fn wide_null(s: &str) -> Vec<u16> {
        s.encode_utf16().chain(std::iter::once(0)).collect()
    }

    fn blend_dark(pixel: u32, factor_pct: u32) -> u32 {
        let (r, g, b) = bgra_pixel_to_rgb(pixel);
        let nr = ((u32::from(r) * factor_pct) / 100) as u8;
        let ng = ((u32::from(g) * factor_pct) / 100) as u8;
        let nb = ((u32::from(b) * factor_pct) / 100) as u8;
        rgb_to_bgra(nr, ng, nb)
    }

    fn fill_rect(buf: &mut [u32], buf_w: i32, rect: PixelBounds, color: u32) {
        let buf_h = (buf.len() as i32) / buf_w.max(1);
        let x0 = rect.left.max(0);
        let y0 = rect.top.max(0);
        let x1 = rect.right.min(buf_w);
        let y1 = rect.bottom.min(buf_h);
        for y in y0..y1 {
            let row = (y as usize) * (buf_w as usize);
            for x in x0..x1 {
                if let Some(slot) = buf.get_mut(row + x as usize) {
                    *slot = color;
                }
            }
        }
    }

    fn stroke_rect(buf: &mut [u32], buf_w: i32, rect: PixelBounds, thickness: i32, color: u32) {
        let t = thickness.max(1);
        fill_rect(
            buf,
            buf_w,
            PixelBounds {
                left: rect.left,
                top: rect.top,
                right: rect.right,
                bottom: rect.top + t,
            },
            color,
        );
        fill_rect(
            buf,
            buf_w,
            PixelBounds {
                left: rect.left,
                top: rect.bottom - t,
                right: rect.right,
                bottom: rect.bottom,
            },
            color,
        );
        fill_rect(
            buf,
            buf_w,
            PixelBounds {
                left: rect.left,
                top: rect.top,
                right: rect.left + t,
                bottom: rect.bottom,
            },
            color,
        );
        fill_rect(
            buf,
            buf_w,
            PixelBounds {
                left: rect.right - t,
                top: rect.top,
                right: rect.right,
                bottom: rect.bottom,
            },
            color,
        );
    }

    fn render_loupe_pixels(
        buf: &mut [u32],
        m: LoupeMetrics,
        grid: &[u32; LOUPE_CELL_COUNT],
        center_rgb: (u8, u8, u8),
    ) {
        let bg = rgb_to_bgra(18, 18, 22);
        let border = rgb_to_bgra(63, 63, 70);
        let buf_w = m.loupe_w;
        buf.fill(bg);

        for gy in 0..LOUPE_GRID_SIZE {
            for gx in 0..LOUPE_GRID_SIZE {
                let px = grid[(gy * LOUPE_GRID_SIZE + gx) as usize];
                let x0 = m.grid_x + gx * m.cell_px;
                let y0 = m.grid_y + gy * m.cell_px;
                fill_rect(
                    buf,
                    buf_w,
                    PixelBounds {
                        left: x0,
                        top: y0,
                        right: x0 + m.cell_px,
                        bottom: y0 + m.cell_px,
                    },
                    px,
                );
                let line_col = blend_dark(px, 78);
                fill_rect(
                    buf,
                    buf_w,
                    PixelBounds {
                        left: x0,
                        top: y0,
                        right: x0 + m.cell_px,
                        bottom: y0 + 1,
                    },
                    line_col,
                );
                fill_rect(
                    buf,
                    buf_w,
                    PixelBounds {
                        left: x0,
                        top: y0,
                        right: x0 + 1,
                        bottom: y0 + m.cell_px,
                    },
                    line_col,
                );
            }
        }

        // Bordo sottile attorno alla griglia 11×11
        stroke_rect(
            buf,
            buf_w,
            PixelBounds {
                left: m.grid_x - 1,
                top: m.grid_y - 1,
                right: m.grid_x + m.grid_px + 1,
                bottom: m.grid_y + m.grid_px + 1,
            },
            1,
            border,
        );

        // Mirino ad alto contrasto sul pixel centrale (5, 5)
        let cx0 = m.grid_x + LOUPE_HALF * m.cell_px;
        let cy0 = m.grid_y + LOUPE_HALF * m.cell_px;
        let is_light = is_light_rgb(center_rgb.0, center_rgb.1, center_rgb.2);
        let outer_ring = if is_light {
            rgb_to_bgra(9, 9, 11)
        } else {
            rgb_to_bgra(255, 255, 255)
        };
        let inner_ring = if is_light {
            rgb_to_bgra(255, 255, 255)
        } else {
            rgb_to_bgra(9, 9, 11)
        };
        stroke_rect(
            buf,
            buf_w,
            PixelBounds {
                left: cx0 - 1,
                top: cy0 - 1,
                right: cx0 + m.cell_px + 1,
                bottom: cy0 + m.cell_px + 1,
            },
            m.border_px,
            outer_ring,
        );
        stroke_rect(
            buf,
            buf_w,
            PixelBounds {
                left: cx0 + m.border_px - 1,
                top: cy0 + m.border_px - 1,
                right: cx0 + m.cell_px - m.border_px + 1,
                bottom: cy0 + m.cell_px - m.border_px + 1,
            },
            1,
            inner_ring,
        );

        // Swatch colore nel footer
        let swatch_y = m.grid_y + m.grid_px + m.pad_px + (m.footer_h - m.swatch_px) / 2;
        let swatch_rect = PixelBounds {
            left: m.grid_x,
            top: swatch_y,
            right: m.grid_x + m.swatch_px,
            bottom: swatch_y + m.swatch_px,
        };
        fill_rect(
            buf,
            buf_w,
            swatch_rect,
            rgb_to_bgra(center_rgb.0, center_rgb.1, center_rgb.2),
        );
        stroke_rect(buf, buf_w, swatch_rect, 1, rgb_to_bgra(113, 113, 122));

        // Bordo esterno della lente
        stroke_rect(
            buf,
            buf_w,
            PixelBounds {
                left: 0,
                top: 0,
                right: m.loupe_w,
                bottom: m.loupe_h,
            },
            m.border_px,
            border,
        );
    }

    unsafe fn monitor_bounds_at(cx: i32, cy: i32, fallback: PixelBounds) -> PixelBounds {
        let mon = MonitorFromPoint(POINT { x: cx, y: cy }, MONITOR_DEFAULTTONEAREST);
        if mon.is_invalid() {
            return fallback;
        }
        let mut info = MONITORINFO {
            cbSize: std::mem::size_of::<MONITORINFO>() as u32,
            ..Default::default()
        };
        if GetMonitorInfoW(mon, &mut info).as_bool() {
            PixelBounds {
                left: info.rcMonitor.left,
                top: info.rcMonitor.top,
                right: info.rcMonitor.right,
                bottom: info.rcMonitor.bottom,
            }
        } else {
            fallback
        }
    }

    #[derive(Clone, Copy)]
    struct LoupePresentArgs {
        hwnd: *mut c_void,
        buf_dc: *mut c_void,
        x: i32,
        y: i32,
        w: i32,
        h: i32,
    }

    unsafe fn present_loupe(args: LoupePresentArgs) {
        let _ = SetWindowPos(
            args.hwnd,
            HWND_TOPMOST as *mut c_void,
            args.x,
            args.y,
            0,
            0,
            SWP_NOSIZE | SWP_NOACTIVATE | SWP_SHOWWINDOW,
        );
        let hdc = GetDC(args.hwnd);
        if !hdc.is_null() {
            let _ = BitBlt(hdc, 0, 0, args.w, args.h, args.buf_dc, 0, 0, SRCCOPY);
            let _ = ReleaseDC(args.hwnd, hdc);
        }
    }

    unsafe fn update_loupe_at(ctx: &mut PickerContext, cx: i32, cy: i32) -> LoupePresentArgs {
        ctx.last_x = cx;
        ctx.last_y = cy;

        let rel_x = cx - ctx.virt.left;
        let rel_y = cy - ctx.virt.top;
        let grid = sample_grid_from_bgra(
            ctx.snap.as_slice(),
            ctx.snap.width,
            ctx.snap.height,
            rel_x,
            rel_y,
        );
        let center_px = grid[LOUPE_CELL_COUNT / 2];
        let (r, g, b) = bgra_pixel_to_rgb(center_px);
        let m = ctx.metrics;

        render_loupe_pixels(ctx.loupe_buf.as_mut_slice(), m, &grid, (r, g, b));
        let _ = GdiFlush();

        let _ = SetBkMode(ctx.loupe_buf.dc, TRANSPARENT_BK);
        let hex = format_hex_rgb(r, g, b);
        let hex_w: Vec<u16> = hex.encode_utf16().collect();
        let rgb_txt = format!("rgb({r}, {g}, {b})");
        let rgb_w: Vec<u16> = rgb_txt.encode_utf16().collect();

        let swatch_y = m.grid_y + m.grid_px + m.pad_px + (m.footer_h - m.swatch_px) / 2;
        let text_x = m.grid_x + m.swatch_px + m.pad_px;

        let old_font = SelectObject(ctx.loupe_buf.dc, ctx.bold_font);
        let _ = SetTextColor(ctx.loupe_buf.dc, rgb_to_colorref(250, 250, 250));
        let _ = TextOutW(
            ctx.loupe_buf.dc,
            text_x,
            swatch_y - 1,
            hex_w.as_ptr(),
            hex_w.len() as i32,
        );

        let _ = SelectObject(ctx.loupe_buf.dc, ctx.small_font);
        let _ = SetTextColor(ctx.loupe_buf.dc, rgb_to_colorref(161, 161, 170));
        let _ = TextOutW(
            ctx.loupe_buf.dc,
            text_x,
            swatch_y + m.swatch_px - m.small_font_px - 2,
            rgb_w.as_ptr(),
            rgb_w.len() as i32,
        );
        let _ = SelectObject(ctx.loupe_buf.dc, old_font);
        let _ = GdiFlush();

        let mon = monitor_bounds_at(cx, cy, ctx.virt);
        let (lx, ly) =
            compute_loupe_position(cx, cy, m.loupe_w, m.loupe_h, m.offset_px, mon, ctx.virt);

        LoupePresentArgs {
            hwnd: ctx.loupe_hwnd,
            buf_dc: ctx.loupe_buf.dc,
            x: lx,
            y: ly,
            w: m.loupe_w,
            h: m.loupe_h,
        }
    }

    unsafe fn confirm_current_pixel(ctx: &mut PickerContext) {
        let mut pt = POINT::default();
        let (cx, cy) = if GetCursorPos(&mut pt).is_ok() {
            (pt.x, pt.y)
        } else {
            (ctx.last_x, ctx.last_y)
        };
        let rel_x = cx - ctx.virt.left;
        let rel_y = cy - ctx.virt.top;
        let grid = sample_grid_from_bgra(
            ctx.snap.as_slice(),
            ctx.snap.width,
            ctx.snap.height,
            rel_x,
            rel_y,
        );
        let (r, g, b) = bgra_pixel_to_rgb(grid[LOUPE_CELL_COUNT / 2]);
        ctx.result = Some(PickedColorPayload {
            hex: format_hex_rgb(r, g, b),
            r,
            g,
            b,
            screen_x: cx,
            screen_y: cy,
        });
    }

    unsafe extern "system" fn catcher_wndproc(
        hwnd: *mut c_void,
        msg: u32,
        wparam: usize,
        lparam: isize,
    ) -> isize {
        match msg {
            WM_ERASEBKGND_MSG => 1,
            WM_DPICHANGED_MSG => 0,
            WM_SETCURSOR_MSG => {
                PICKER_CTX.with(|cell| {
                    if let Ok(guard) = cell.try_borrow() {
                        if let Some(ctx) = guard.as_ref() {
                            if !ctx.cross_cursor.is_null() {
                                let _ = SetCursor(ctx.cross_cursor);
                            }
                        }
                    }
                });
                1
            }
            WM_PAINT_MSG => {
                let mut ps = PaintStruct {
                    hdc: ptr::null_mut(),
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
                let hdc = BeginPaint(hwnd, &mut ps);
                if !hdc.is_null() {
                    PICKER_CTX.with(|cell| {
                        if let Ok(guard) = cell.try_borrow() {
                            if let Some(ctx) = guard.as_ref() {
                                let w = (ps.rc_paint.right - ps.rc_paint.left).max(0);
                                let h = (ps.rc_paint.bottom - ps.rc_paint.top).max(0);
                                if w > 0 && h > 0 {
                                    let _ = BitBlt(
                                        hdc,
                                        ps.rc_paint.left,
                                        ps.rc_paint.top,
                                        w,
                                        h,
                                        ctx.snap.dc,
                                        ps.rc_paint.left,
                                        ps.rc_paint.top,
                                        SRCCOPY,
                                    );
                                }
                            }
                        }
                    });
                }
                let _ = EndPaint(hwnd, &ps);
                0
            }
            WM_MOUSEMOVE_MSG => {
                let mut pt = POINT::default();
                if GetCursorPos(&mut pt).is_ok() {
                    let present = PICKER_CTX.with(|cell| {
                        cell.borrow_mut()
                            .as_mut()
                            .map(|ctx| update_loupe_at(ctx, pt.x, pt.y))
                    });
                    if let Some(args) = present {
                        present_loupe(args);
                    }
                }
                0
            }
            WM_LBUTTONDOWN_MSG => {
                PICKER_CTX.with(|cell| {
                    if let Some(ctx) = cell.borrow_mut().as_mut() {
                        confirm_current_pixel(ctx);
                    }
                });
                PostQuitMessage(0);
                0
            }
            WM_RBUTTONDOWN_MSG | WM_MBUTTONDOWN_MSG | WM_CLOSE_MSG => {
                PICKER_CTX.with(|cell| {
                    if let Some(ctx) = cell.borrow_mut().as_mut() {
                        ctx.result = None;
                    }
                });
                PostQuitMessage(0);
                0
            }
            WM_KEYDOWN_MSG => match wparam {
                VK_ESCAPE => {
                    PICKER_CTX.with(|cell| {
                        if let Some(ctx) = cell.borrow_mut().as_mut() {
                            ctx.result = None;
                        }
                    });
                    PostQuitMessage(0);
                    0
                }
                VK_RETURN | VK_SPACE => {
                    PICKER_CTX.with(|cell| {
                        if let Some(ctx) = cell.borrow_mut().as_mut() {
                            confirm_current_pixel(ctx);
                        }
                    });
                    PostQuitMessage(0);
                    0
                }
                VK_LEFT | VK_RIGHT | VK_UP | VK_DOWN => {
                    let mut pt = POINT::default();
                    if GetCursorPos(&mut pt).is_ok() {
                        let (nx, ny) = match wparam {
                            VK_LEFT => (pt.x - 1, pt.y),
                            VK_RIGHT => (pt.x + 1, pt.y),
                            VK_UP => (pt.x, pt.y - 1),
                            _ => (pt.x, pt.y + 1),
                        };
                        let _ = SetCursorPos(nx, ny);
                        let present = PICKER_CTX.with(|cell| {
                            cell.borrow_mut()
                                .as_mut()
                                .map(|ctx| update_loupe_at(ctx, nx, ny))
                        });
                        if let Some(args) = present {
                            present_loupe(args);
                        }
                    }
                    0
                }
                _ => 0,
            },
            _ => DefWindowProcW(hwnd, msg, wparam, lparam),
        }
    }

    unsafe extern "system" fn loupe_wndproc(
        hwnd: *mut c_void,
        msg: u32,
        wparam: usize,
        lparam: isize,
    ) -> isize {
        match msg {
            WM_ERASEBKGND_MSG => 1,
            WM_DPICHANGED_MSG => 0,
            WM_PAINT_MSG => {
                let mut ps = PaintStruct {
                    hdc: ptr::null_mut(),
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
                let hdc = BeginPaint(hwnd, &mut ps);
                if !hdc.is_null() {
                    PICKER_CTX.with(|cell| {
                        if let Ok(guard) = cell.try_borrow() {
                            if let Some(ctx) = guard.as_ref() {
                                let m = ctx.metrics;
                                let _ = BitBlt(
                                    hdc,
                                    0,
                                    0,
                                    m.loupe_w,
                                    m.loupe_h,
                                    ctx.loupe_buf.dc,
                                    0,
                                    0,
                                    SRCCOPY,
                                );
                            }
                        }
                    });
                }
                let _ = EndPaint(hwnd, &ps);
                0
            }
            _ => DefWindowProcW(hwnd, msg, wparam, lparam),
        }
    }

    unsafe fn run_picker_blocking() -> Result<Option<PickedColorPayload>, String> {
        let _guard = PickerActiveGuard;

        let vx = GetSystemMetrics(SM_XVIRTUALSCREEN);
        let vy = GetSystemMetrics(SM_YVIRTUALSCREEN);
        let vw = GetSystemMetrics(SM_CXVIRTUALSCREEN);
        let vh = GetSystemMetrics(SM_CYVIRTUALSCREEN);
        if vw <= 0 || vh <= 0 {
            return Err("Impossibile determinare le dimensioni dello schermo.".to_string());
        }
        let virt = PixelBounds {
            left: vx,
            top: vy,
            right: vx.saturating_add(vw),
            bottom: vy.saturating_add(vh),
        };

        let screen_dc = GetDC(ptr::null_mut());
        if screen_dc.is_null() {
            return Err("GetDC schermo non riuscito.".to_string());
        }
        let dpi_raw = GetDeviceCaps(screen_dc, LOGPIXELSX);
        let dpi = if dpi_raw > 0 { dpi_raw as u32 } else { 96 };
        let metrics = compute_loupe_metrics(dpi);

        let snap_res = DibBuffer::new(screen_dc, vw, vh).and_then(|snap| {
            let blt_ok = BitBlt(
                snap.dc,
                0,
                0,
                vw,
                vh,
                screen_dc,
                vx,
                vy,
                SRCCOPY | CAPTUREBLT,
            );
            if blt_ok == 0 {
                Err("Cattura schermo GDI fallita.".to_string())
            } else {
                Ok(snap)
            }
        });
        let loupe_res = DibBuffer::new(screen_dc, metrics.loupe_w, metrics.loupe_h);
        let _ = ReleaseDC(ptr::null_mut(), screen_dc);

        let snap = snap_res?;
        let loupe_buf = loupe_res?;

        let h_inst = GetModuleHandleW(ptr::null());
        let cross_cursor = LoadCursorW(ptr::null_mut(), IDC_CROSS as *const u16);

        let catcher_cls = wide_null("LemboColorPickerCatcher");
        let loupe_cls = wide_null("LemboColorPickerLoupe");
        let empty_title = wide_null("");

        let wc_catcher = WndClassW {
            style: 0,
            lpfn_wnd_proc: Some(catcher_wndproc),
            cb_cls_extra: 0,
            cb_wnd_extra: 0,
            h_instance: h_inst,
            h_icon: ptr::null_mut(),
            h_cursor: cross_cursor,
            hbr_background: ptr::null_mut(),
            lpsz_menu_name: ptr::null(),
            lpsz_class_name: catcher_cls.as_ptr(),
        };
        let _ = RegisterClassW(&wc_catcher);

        let wc_loupe = WndClassW {
            style: 0,
            lpfn_wnd_proc: Some(loupe_wndproc),
            cb_cls_extra: 0,
            cb_wnd_extra: 0,
            h_instance: h_inst,
            h_icon: ptr::null_mut(),
            h_cursor: ptr::null_mut(),
            hbr_background: ptr::null_mut(),
            lpsz_menu_name: ptr::null(),
            lpsz_class_name: loupe_cls.as_ptr(),
        };
        let _ = RegisterClassW(&wc_loupe);

        let consolas = wide_null("Consolas");
        let segoe = wide_null("Segoe UI");
        let bold_font = CreateFontW(
            -metrics.bold_font_px,
            0,
            0,
            0,
            FW_BOLD,
            0,
            0,
            0,
            DEFAULT_CHARSET,
            0,
            0,
            CLEARTYPE_QUALITY,
            0,
            consolas.as_ptr(),
        );
        let small_font = CreateFontW(
            -metrics.small_font_px,
            0,
            0,
            0,
            FW_NORMAL,
            0,
            0,
            0,
            DEFAULT_CHARSET,
            0,
            0,
            CLEARTYPE_QUALITY,
            0,
            segoe.as_ptr(),
        );

        let catcher_hwnd = CreateWindowExW(
            WS_EX_TOPMOST | WS_EX_TOOLWINDOW,
            catcher_cls.as_ptr(),
            empty_title.as_ptr(),
            WS_POPUP,
            vx,
            vy,
            vw,
            vh,
            ptr::null_mut(),
            ptr::null_mut(),
            h_inst,
            ptr::null_mut(),
        );
        if catcher_hwnd.is_null() {
            if !bold_font.is_null() {
                let _ = DeleteObject(bold_font);
            }
            if !small_font.is_null() {
                let _ = DeleteObject(small_font);
            }
            return Err("Impossibile creare la finestra del contagocce.".to_string());
        }

        let loupe_hwnd = CreateWindowExW(
            WS_EX_TOPMOST | WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE | WS_EX_TRANSPARENT,
            loupe_cls.as_ptr(),
            empty_title.as_ptr(),
            WS_POPUP,
            vx,
            vy,
            metrics.loupe_w,
            metrics.loupe_h,
            ptr::null_mut(),
            ptr::null_mut(),
            h_inst,
            ptr::null_mut(),
        );
        if loupe_hwnd.is_null() {
            let _ = DestroyWindow(catcher_hwnd);
            if !bold_font.is_null() {
                let _ = DeleteObject(bold_font);
            }
            if !small_font.is_null() {
                let _ = DeleteObject(small_font);
            }
            return Err("Impossibile creare la lente 11×11.".to_string());
        }

        let rgn = CreateRoundRectRgn(
            0,
            0,
            metrics.loupe_w + 1,
            metrics.loupe_h + 1,
            metrics.corner_d,
            metrics.corner_d,
        );
        if !rgn.is_null() && SetWindowRgn(loupe_hwnd, rgn, 1) == 0 {
            let _ = DeleteObject(rgn);
        }

        let mut init_pt = POINT::default();
        let (init_x, init_y) = if GetCursorPos(&mut init_pt).is_ok() {
            (init_pt.x, init_pt.y)
        } else {
            (vx + vw / 2, vy + vh / 2)
        };

        ACTIVE_CATCHER_HWND.store(catcher_hwnd as isize, Ordering::SeqCst);

        PICKER_CTX.with(|cell| {
            *cell.borrow_mut() = Some(PickerContext {
                snap,
                loupe_buf,
                bold_font,
                small_font,
                cross_cursor,
                catcher_hwnd,
                loupe_hwnd,
                virt,
                metrics,
                last_x: init_x,
                last_y: init_y,
                result: None,
            });
        });

        let _ = ShowWindow(catcher_hwnd, SW_SHOW);
        let _ = SetWindowPos(
            catcher_hwnd,
            HWND_TOPMOST as *mut c_void,
            vx,
            vy,
            vw,
            vh,
            SWP_SHOWWINDOW,
        );
        let _ = SetForegroundWindow(catcher_hwnd);
        let _ = SetFocus(catcher_hwnd);
        if !cross_cursor.is_null() {
            let _ = SetCursor(cross_cursor);
        }

        let init_present = PICKER_CTX.with(|cell| {
            cell.borrow_mut()
                .as_mut()
                .map(|ctx| update_loupe_at(ctx, init_x, init_y))
        });
        if let Some(args) = init_present {
            present_loupe(args);
        }

        let mut msg = WinMsg {
            hwnd: ptr::null_mut(),
            message: 0,
            w_param: 0,
            l_param: 0,
            time: 0,
            pt: POINT::default(),
        };
        while GetMessageW(&mut msg, ptr::null_mut(), 0, 0) > 0 {
            let _ = TranslateMessage(&msg);
            let _ = DispatchMessageW(&msg);
        }

        let picked = PICKER_CTX.with(|cell| {
            let mut ctx = cell.borrow_mut().take()?;
            ctx.result.take()
        });
        Ok(picked)
    }

    pub async fn pick_screen_color() -> Result<Option<PickedColorPayload>, String> {
        if PICKER_ACTIVE
            .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
            .is_err()
        {
            return Err("Selettore colore già attivo.".to_string());
        }
        let (tx, rx) = tokio::sync::oneshot::channel();
        let spawn_res = std::thread::Builder::new()
            .name("lembo-color-picker".to_string())
            .spawn(move || {
                let res = unsafe { run_picker_blocking() };
                let _ = tx.send(res);
            });
        if let Err(err) = spawn_res {
            PICKER_ACTIVE.store(false, Ordering::SeqCst);
            return Err(format!("Impossibile avviare il contagocce: {err}"));
        }
        rx.await
            .unwrap_or_else(|_| Err("Thread contagocce interrotto.".to_string()))
    }

    pub fn cancel_active_picker() {
        let hwnd_raw = ACTIVE_CATCHER_HWND.load(Ordering::SeqCst);
        if hwnd_raw != 0 {
            unsafe {
                let _ = PostMessageW(hwnd_raw as *mut c_void, WM_CLOSE_MSG, 0, 0);
            }
        }
    }
}

#[cfg(not(windows))]
mod win {
    use super::PickedColorPayload;

    pub async fn pick_screen_color() -> Result<Option<PickedColorPayload>, String> {
        Err("Il contagocce schermo è disponibile solo su Windows.".to_string())
    }

    pub fn cancel_active_picker() {}
}

pub fn cancel_active_color_picker() {
    win::cancel_active_picker();
}

#[tauri::command]
pub async fn pick_screen_color() -> Result<Option<PickedColorPayload>, String> {
    win::pick_screen_color().await
}

#[tauri::command]
pub fn copy_color_text(text: String) -> Result<(), String> {
    let trimmed = text.trim();
    if trimmed.is_empty() || trimmed.len() > 128 {
        return Err("Valore colore non valido.".to_string());
    }
    crate::plugins::clipboard::copy_text_to_clipboard(trimmed)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn converts_bgra_pixels_and_formats_hex_and_colorref() {
        let px = rgb_to_bgra(14, 165, 233);
        assert_eq!(bgra_pixel_to_rgb(px), (14, 165, 233));
        assert_eq!(format_hex_rgb(14, 165, 233), "#0EA5E9");
        assert_eq!(rgb_to_colorref(14, 165, 233), 0x00E9_A50E);
        assert!(is_light_rgb(255, 255, 255));
        assert!(!is_light_rgb(9, 9, 11));
    }

    #[test]
    fn computes_loupe_metrics_across_dpi_scales() {
        let std_m = compute_loupe_metrics(96);
        assert_eq!(std_m.grid_px, std_m.cell_px * 11);
        assert!(std_m.loupe_w >= std_m.grid_px + std_m.pad_px * 2);
        let hidpi_m = compute_loupe_metrics(216);
        assert!(hidpi_m.cell_px > std_m.cell_px);
        assert!(hidpi_m.loupe_w > std_m.loupe_w);
    }

    #[test]
    fn flips_and_clamps_loupe_position_at_monitor_edges() {
        let mon = PixelBounds {
            left: 0,
            top: 0,
            right: 1920,
            bottom: 1080,
        };
        let pos_mid = compute_loupe_position(500, 300, 180, 220, 18, mon, mon);
        assert_eq!(pos_mid, (518, 318));
        let pos_corner = compute_loupe_position(1900, 1060, 180, 220, 18, mon, mon);
        assert_eq!(pos_corner, (1702, 822));
    }

    #[test]
    fn samples_11x11_grid_safely_with_out_of_bounds_fallback() {
        let w = 4i32;
        let h = 4i32;
        let mut pixels = vec![0u32; (w * h) as usize];
        pixels[0] = rgb_to_bgra(255, 0, 128);
        let grid = sample_grid_from_bgra(&pixels, w, h, 0, 0);
        assert_eq!(grid[LOUPE_CELL_COUNT / 2], rgb_to_bgra(255, 0, 128));
        assert_eq!(grid[0], FALLBACK_BGRA_PIXEL);
        assert_eq!(grid[LOUPE_CELL_COUNT - 1], FALLBACK_BGRA_PIXEL);
    }
}
