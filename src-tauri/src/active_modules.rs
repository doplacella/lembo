use std::sync::atomic::{AtomicBool, Ordering};

/// Finché il frontend non invia il primo `sync_active_modules`, tutte le capability
/// restano considerate attive per evitare condizioni di gara all'avvio.
static HAS_SYNCED: AtomicBool = AtomicBool::new(false);

static BATTERY_ACTIVE: AtomicBool = AtomicBool::new(true);
static BT_BATTERY_ACTIVE: AtomicBool = AtomicBool::new(true);
static BT_MANAGER_ACTIVE: AtomicBool = AtomicBool::new(true);
static CLIPBOARD_ACTIVE: AtomicBool = AtomicBool::new(true);
static CLOCK_ACTIVE: AtomicBool = AtomicBool::new(true);
static COLORPICKER_ACTIVE: AtomicBool = AtomicBool::new(true);
static DOWNLOADS_ACTIVE: AtomicBool = AtomicBool::new(true);
static DROPSHELF_ACTIVE: AtomicBool = AtomicBool::new(true);
static FILETOOLS_ACTIVE: AtomicBool = AtomicBool::new(true);
static GOOGLE_ACTIVE: AtomicBool = AtomicBool::new(true);
static LAN_SHARE_ACTIVE: AtomicBool = AtomicBool::new(true);
static LOCAL_MEDIA_ACTIVE: AtomicBool = AtomicBool::new(true);
static MEETINGS_ACTIVE: AtomicBool = AtomicBool::new(true);
static NETWORK_ACTIVE: AtomicBool = AtomicBool::new(true);
static NEWS_ACTIVE: AtomicBool = AtomicBool::new(true);
static NOTES_ACTIVE: AtomicBool = AtomicBool::new(true);
static POMODORO_ACTIVE: AtomicBool = AtomicBool::new(true);
static QUICKACTIONS_ACTIVE: AtomicBool = AtomicBool::new(true);
static RECENT_FILES_ACTIVE: AtomicBool = AtomicBool::new(true);
static SCREENSHOT_ACTIVE: AtomicBool = AtomicBool::new(true);
static SMTC_ACTIVE: AtomicBool = AtomicBool::new(true);
static SUPPORT_ACTIVE: AtomicBool = AtomicBool::new(true);
static SYSMON_ACTIVE: AtomicBool = AtomicBool::new(true);
static TRANSLATOR_ACTIVE: AtomicBool = AtomicBool::new(true);
static VOLUME_ACTIVE: AtomicBool = AtomicBool::new(true);
static WEATHER_ACTIVE: AtomicBool = AtomicBool::new(true);
static WEBRADIO_ACTIVE: AtomicBool = AtomicBool::new(true);
static WHATSAPP_ACTIVE: AtomicBool = AtomicBool::new(true);
static WIFI_MANAGER_ACTIVE: AtomicBool = AtomicBool::new(true);

fn flag_for_id(id: &str) -> Option<&'static AtomicBool> {
    match id {
        "battery" => Some(&BATTERY_ACTIVE),
        "bt_battery" => Some(&BT_BATTERY_ACTIVE),
        "bt_manager" => Some(&BT_MANAGER_ACTIVE),
        "clipboard" => Some(&CLIPBOARD_ACTIVE),
        "clock" => Some(&CLOCK_ACTIVE),
        "colorpicker" => Some(&COLORPICKER_ACTIVE),
        "downloads" => Some(&DOWNLOADS_ACTIVE),
        "dropshelf" => Some(&DROPSHELF_ACTIVE),
        "filetools" => Some(&FILETOOLS_ACTIVE),
        "google" => Some(&GOOGLE_ACTIVE),
        "lan_share" => Some(&LAN_SHARE_ACTIVE),
        "local_media" => Some(&LOCAL_MEDIA_ACTIVE),
        "meetings" => Some(&MEETINGS_ACTIVE),
        "network" => Some(&NETWORK_ACTIVE),
        "news" => Some(&NEWS_ACTIVE),
        "notes" => Some(&NOTES_ACTIVE),
        "pomodoro" => Some(&POMODORO_ACTIVE),
        "quickactions" => Some(&QUICKACTIONS_ACTIVE),
        "recent_files" => Some(&RECENT_FILES_ACTIVE),
        "screenshot" => Some(&SCREENSHOT_ACTIVE),
        "smtc" => Some(&SMTC_ACTIVE),
        "support" => Some(&SUPPORT_ACTIVE),
        "sysmon" => Some(&SYSMON_ACTIVE),
        "translator" => Some(&TRANSLATOR_ACTIVE),
        "volume" => Some(&VOLUME_ACTIVE),
        "weather" => Some(&WEATHER_ACTIVE),
        "webradio" => Some(&WEBRADIO_ACTIVE),
        "whatsapp" => Some(&WHATSAPP_ACTIVE),
        "wifi_manager" => Some(&WIFI_MANAGER_ACTIVE),
        _ => None,
    }
}

const ALL_CAPABILITY_IDS: &[&str] = &[
    "battery",
    "bt_battery",
    "bt_manager",
    "clipboard",
    "clock",
    "colorpicker",
    "downloads",
    "dropshelf",
    "filetools",
    "google",
    "lan_share",
    "local_media",
    "meetings",
    "network",
    "news",
    "notes",
    "pomodoro",
    "quickactions",
    "recent_files",
    "screenshot",
    "smtc",
    "support",
    "sysmon",
    "translator",
    "volume",
    "weather",
    "webradio",
    "whatsapp",
    "wifi_manager",
];

/// Restituisce `true` se la capability richiesta è attiva (o se la prima sincronizzazione
/// dal frontend non è ancora avvenuta).
pub fn is_module_active(id: &str) -> bool {
    if !HAS_SYNCED.load(Ordering::SeqCst) {
        return true;
    }
    flag_for_id(id)
        .map(|flag| flag.load(Ordering::SeqCst))
        .unwrap_or(true)
}

pub fn apply_active_modules(active: &[String]) {
    for id in ALL_CAPABILITY_IDS {
        if let Some(flag) = flag_for_id(id) {
            flag.store(false, Ordering::SeqCst);
        }
    }
    for raw in active {
        if let Some(flag) = flag_for_id(raw.trim()) {
            flag.store(true, Ordering::SeqCst);
        }
    }
    HAS_SYNCED.store(true, Ordering::SeqCst);
}

#[tauri::command]
pub fn sync_active_modules(active: Vec<String>) {
    apply_active_modules(&active);
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn defaults_active_then_tracks_synced_subset_accurately() {
        HAS_SYNCED.store(false, Ordering::SeqCst);
        assert!(is_module_active("weather"));
        assert!(is_module_active("sysmon"));
        assert!(is_module_active("unknown_future_cap"));

        apply_active_modules(&["clock".to_string(), "  weather ".to_string()]);
        assert!(is_module_active("clock"));
        assert!(is_module_active("weather"));
        assert!(!is_module_active("sysmon"));
        assert!(!is_module_active("clipboard"));
        assert!(!is_module_active("smtc"));
        assert!(is_module_active("unknown_future_cap"));

        // Ripristina stato neutro per gli altri test in parallelo
        let all: Vec<String> = ALL_CAPABILITY_IDS
            .iter()
            .map(|s| (*s).to_string())
            .collect();
        apply_active_modules(&all);
    }

    #[test]
    fn capability_registry_has_no_duplicates_and_all_flags_mapped() {
        let mut seen = std::collections::HashSet::new();
        for id in ALL_CAPABILITY_IDS {
            assert!(seen.insert(*id), "ID duplicato: {id}");
            assert!(flag_for_id(id).is_some(), "Flag mancante per {id}");
        }
        assert_eq!(ALL_CAPABILITY_IDS.len(), 29);
    }
}
