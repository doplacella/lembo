const BAR_ZOOM_MIN: f64 = 0.75;
const BAR_ZOOM_MAX: f64 = 1.5;
const BAR_ZOOM_AUTO_MIN_HIDPI: f64 = 0.85;
const BAR_ZOOM_AUTO_MIN_STD: f64 = 1.0;
const BAR_ZOOM_AUTO_MAX: f64 = 1.35;

pub(crate) fn default_bar_zoom() -> f64 {
    1.0
}

pub(crate) fn clamp_bar_zoom(raw: f64) -> f64 {
    if !raw.is_finite() {
        return 1.0;
    }
    (raw.clamp(BAR_ZOOM_MIN, BAR_ZOOM_MAX) * 100.0).round() / 100.0
}

/// Calcola lo zoom automatico della barra in base alla risoluzione logica del monitor attivo.
/// Sui display a DPI standard (< 125%) mantiene un minimo di 1.0 per preservare nitidi i font
/// da 10px; sui portatili/schermi HiDPI (>= 125%) consente 0.85–0.95 per bilanciare gli ingombri.
fn compute_auto_bar_zoom(width_px: u32, height_px: u32, scale_factor: f64) -> f64 {
    let sf = if scale_factor.is_finite() && scale_factor > 0.0 {
        scale_factor.max(0.5)
    } else {
        1.0
    };
    let lw = (width_px as f64) / sf;
    let lh = (height_px as f64) / sf;
    if !lw.is_finite() || !lh.is_finite() || lw <= 0.0 || lh <= 0.0 {
        return 1.0;
    }
    let raw = (lw / 1920.0).sqrt().min((lh / 1080.0).sqrt());
    let min_auto = if sf >= 1.25 {
        BAR_ZOOM_AUTO_MIN_HIDPI
    } else {
        BAR_ZOOM_AUTO_MIN_STD
    };
    (((raw * 20.0).round() / 20.0).clamp(min_auto, BAR_ZOOM_AUTO_MAX) * 100.0).round() / 100.0
}

pub(crate) fn resolve_effective_bar_zoom(
    bar_zoom: f64,
    bar_zoom_auto: bool,
    width_px: u32,
    height_px: u32,
    scale_factor: f64,
) -> f64 {
    if bar_zoom_auto {
        compute_auto_bar_zoom(width_px, height_px, scale_factor)
    } else {
        clamp_bar_zoom(bar_zoom)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn clamps_and_rounds_bar_zoom_safely() {
        assert_eq!(clamp_bar_zoom(f64::NAN), 1.0);
        assert_eq!(clamp_bar_zoom(f64::INFINITY), 1.0);
        assert_eq!(clamp_bar_zoom(0.2), 0.75);
        assert_eq!(clamp_bar_zoom(2.4), 1.5);
        assert_eq!(clamp_bar_zoom(1.154), 1.15);
        assert_eq!(clamp_bar_zoom(1.25), 1.25);
    }

    #[test]
    fn computes_auto_bar_zoom_for_standard_hidpi_and_4k_monitors() {
        // Display standard 100% DPI: mai sotto 1.0 per preservare la nitidezza dei font >= 10px
        assert_eq!(compute_auto_bar_zoom(1366, 768, 1.0), 1.0);
        assert_eq!(compute_auto_bar_zoom(1920, 1080, 1.0), 1.0);
        assert_eq!(compute_auto_bar_zoom(2560, 1440, 1.0), 1.15);
        assert_eq!(compute_auto_bar_zoom(3440, 1440, 1.0), 1.15);
        assert_eq!(compute_auto_bar_zoom(3840, 2160, 1.0), 1.35);

        // Portatili e schermi HiDPI (>= 125%): riduzione controllata 0.85-0.95
        assert_eq!(compute_auto_bar_zoom(1920, 1080, 1.25), 0.9);
        assert_eq!(compute_auto_bar_zoom(1920, 1080, 1.5), 0.85);
        assert_eq!(compute_auto_bar_zoom(2880, 1800, 2.0), 0.85);
        assert_eq!(compute_auto_bar_zoom(3840, 2160, 1.5), 1.15);
        assert_eq!(compute_auto_bar_zoom(3840, 2160, 2.0), 1.0);
        assert_eq!(compute_auto_bar_zoom(3840, 2160, 2.25), 0.95);

        // Valori degeneri
        assert_eq!(compute_auto_bar_zoom(0, 1080, 1.0), 1.0);
        assert_eq!(compute_auto_bar_zoom(1920, 1080, f64::NAN), 1.0);

        // Risoluzione effettiva in modalità manuale vs auto
        assert_eq!(
            resolve_effective_bar_zoom(1.25, false, 1920, 1080, 1.25),
            1.25
        );
        assert_eq!(
            resolve_effective_bar_zoom(1.25, true, 1920, 1080, 1.25),
            0.9
        );
    }
}
