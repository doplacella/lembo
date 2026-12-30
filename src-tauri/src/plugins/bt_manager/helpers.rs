use super::models::BluetoothManagedDevice;
use std::collections::{HashMap, HashSet};

pub(super) fn format_mac_address(addr: u64) -> String {
    let b = addr.to_le_bytes();
    format!(
        "{:02X}:{:02X}:{:02X}:{:02X}:{:02X}:{:02X}",
        b[5], b[4], b[3], b[2], b[1], b[0]
    )
}

pub(super) fn parse_mac_address_hex(raw: &str) -> Option<u64> {
    let cleaned: String = raw.chars().filter(|ch| ch.is_ascii_hexdigit()).collect();
    if cleaned.len() != 12 {
        return None;
    }
    u64::from_str_radix(&cleaned, 16).ok()
}

pub(super) fn extract_remote_mac_from_device_id(device_id: &str) -> Option<String> {
    let suffix = device_id.rsplit('-').next()?.trim();
    let addr = parse_mac_address_hex(suffix)?;
    Some(format_mac_address(addr))
}

pub(super) fn classify_transport_from_id(device_id: &str) -> &'static str {
    let lower = device_id.trim().to_ascii_lowercase();
    if lower.starts_with("bluetoothle#") {
        "ble"
    } else {
        "classic"
    }
}

pub(super) fn classify_bluetooth_cod(cod: u32) -> &'static str {
    let major = (cod >> 8) & 0x1F;
    let minor = (cod >> 2) & 0x3F;
    match major {
        0x02 => "phone",
        0x04 => match minor {
            0x01 | 0x02 | 0x06 => "headphones",
            0x04 | 0x05 | 0x07 | 0x08 | 0x0A => "speaker",
            _ => "headphones",
        },
        0x05 => {
            let group = minor & 0x30;
            if group == 0x10 || group == 0x30 {
                "keyboard"
            } else if group == 0x20 {
                "mouse"
            } else if (minor & 0x0F) == 1 || (minor & 0x0F) == 2 {
                "controller"
            } else {
                "other"
            }
        }
        _ => "other",
    }
}

pub(super) fn infer_device_kind_from_name(name: &str) -> &'static str {
    let lower = name.to_ascii_lowercase();
    if lower.contains("airpod")
        || lower.contains("buds")
        || lower.contains("headphone")
        || lower.contains("headset")
        || lower.contains("cuffie")
        || lower.contains("wh-1000")
        || lower.contains("wf-1000")
        || lower.contains("qc")
    {
        "headphones"
    } else if lower.contains("speaker") || lower.contains("boom") || lower.contains("jbl") {
        "speaker"
    } else if lower.contains("mouse")
        || lower.contains("mx master")
        || lower.contains("mx anywhere")
    {
        "mouse"
    } else if lower.contains("keyboard") || lower.contains("keychron") || lower.contains("tastiera")
    {
        "keyboard"
    } else if lower.contains("xbox")
        || lower.contains("dualsense")
        || lower.contains("dualshock")
        || lower.contains("controller")
        || lower.contains("gamepad")
    {
        "controller"
    } else if lower.contains("iphone") || lower.contains("pixel") || lower.contains("galaxy") {
        "phone"
    } else {
        "other"
    }
}

pub(super) fn is_bt_base_uuid_tail(data2: u16, data3: u16, data4: &[u8; 8]) -> bool {
    data2 == 0x0000 && data3 == 0x1000 && *data4 == [0x80, 0x00, 0x00, 0x80, 0x5F, 0x9B, 0x34, 0xFB]
}

pub(super) fn is_audio_service_uuid(data1: u32, data2: u16, data3: u16, data4: &[u8; 8]) -> bool {
    if !is_bt_base_uuid_tail(data2, data3, data4) {
        return false;
    }
    matches!(
        data1,
        0x0000_1108 | 0x0000_110A | 0x0000_110B | 0x0000_110C | 0x0000_110E | 0x0000_111E
    )
}

pub(super) fn sort_managed_devices(items: &mut [BluetoothManagedDevice]) {
    items.sort_by(|a, b| {
        b.is_connected.cmp(&a.is_connected).then_with(|| {
            a.name
                .to_ascii_lowercase()
                .cmp(&b.name.to_ascii_lowercase())
        })
    });
}

pub(super) fn build_device_dedup_key(
    transport: &str,
    address_hex: &str,
    fallback_id: &str,
) -> String {
    if !address_hex.is_empty() {
        format!("{transport}:{address_hex}")
    } else {
        format!("{transport}:{}", fallback_id.to_ascii_lowercase())
    }
}

pub(super) fn merge_paired_lists(
    classic_bth: Vec<BluetoothManagedDevice>,
    winrt_paired: Vec<BluetoothManagedDevice>,
) -> Vec<BluetoothManagedDevice> {
    let mut by_key: HashMap<String, BluetoothManagedDevice> = HashMap::new();

    for dev in classic_bth {
        let key = build_device_dedup_key(&dev.transport, &dev.address_hex, &dev.id);
        by_key.insert(key, dev);
    }

    for dev in winrt_paired {
        let key = build_device_dedup_key(&dev.transport, &dev.address_hex, &dev.id);
        if let Some(existing) = by_key.get_mut(&key) {
            // Conserva l'ID WinRT reale per UnpairAsync e mantiene i flag bthprops Classic
            existing.id = dev.id;
            if existing.name.trim().is_empty() && !dev.name.trim().is_empty() {
                existing.name = dev.name;
            }
            existing.is_connected = existing.is_connected || dev.is_connected;
        } else {
            by_key.insert(key, dev);
        }
    }

    let mut out: Vec<BluetoothManagedDevice> = by_key.into_values().collect();
    sort_managed_devices(&mut out);
    out
}

pub(super) fn filter_discovered_against_paired(
    discovered: &HashMap<String, BluetoothManagedDevice>,
    paired: &[BluetoothManagedDevice],
) -> Vec<BluetoothManagedDevice> {
    let paired_keys: HashSet<String> = paired
        .iter()
        .map(|d| build_device_dedup_key(&d.transport, &d.address_hex, &d.id))
        .collect();
    let mut out: Vec<BluetoothManagedDevice> = discovered
        .values()
        .filter(|d| {
            let k = build_device_dedup_key(&d.transport, &d.address_hex, &d.id);
            !paired_keys.contains(&k)
        })
        .cloned()
        .collect();
    sort_managed_devices(&mut out);
    out
}

pub(super) fn map_pairing_status_message(status: &str) -> (bool, String) {
    match status {
        "Paired" => (true, "Dispositivo associato.".to_string()),
        "AlreadyPaired" => (true, "Dispositivo già associato.".to_string()),
        "AuthenticationTimeout" => (false, "Tempo scaduto durante la conferma.".to_string()),
        "AuthenticationFailure" | "AuthenticationNotAllowed" => {
            (false, "PIN o autenticazione rifiutata.".to_string())
        }
        "ConnectionRejected" | "RejectedByHandler" | "PairingCanceled" => {
            (false, "Associazione annullata.".to_string())
        }
        "AccessDenied" => (false, "Accesso Bluetooth negato da Windows.".to_string()),
        "NotReadyToPair" => (
            false,
            "Dispositivo non pronto per l'associazione.".to_string(),
        ),
        "OperationAlreadyInProgress" => {
            (false, "Un'altra associazione è già in corso.".to_string())
        }
        _ => (false, format!("Associazione non riuscita ({status}).")),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample_dev(
        id: &str,
        name: &str,
        addr: &str,
        transport: &str,
        connected: bool,
        can_disc: bool,
    ) -> BluetoothManagedDevice {
        BluetoothManagedDevice {
            id: id.to_string(),
            name: name.to_string(),
            address_hex: addr.to_string(),
            transport: transport.to_string(),
            device_kind: "other".to_string(),
            is_paired: true,
            is_connected: connected,
            can_pair: false,
            can_disconnect: can_disc,
        }
    }

    #[test]
    fn formats_and_parses_mac_addresses_and_aep_ids() {
        assert_eq!(format_mac_address(0x0011_2233_4455), "00:11:22:33:44:55");
        assert_eq!(
            parse_mac_address_hex("00:11:22:33:44:55"),
            Some(0x0011_2233_4455)
        );
        assert_eq!(parse_mac_address_hex("invalid"), None);
        assert_eq!(
            extract_remote_mac_from_device_id(
                "BluetoothLE#BluetoothLE00:aa:bb:cc:dd:ee-12:34:56:78:9a:bc"
            )
            .as_deref(),
            Some("12:34:56:78:9A:BC")
        );
        assert_eq!(
            classify_transport_from_id("BluetoothLE#BluetoothLE00-11"),
            "ble"
        );
        assert_eq!(
            classify_transport_from_id("Bluetooth#Bluetooth00-11"),
            "classic"
        );
    }

    #[test]
    fn classifies_bluetooth_cod_and_audio_service_uuids() {
        // Major 0x04 (Audio/Video), Minor 0x06 (Headphones), Minor 0x05 (Loudspeaker)
        let hp = (0x04 << 8) | (0x06 << 2);
        let sp = (0x04 << 8) | (0x05 << 2);
        assert_eq!(classify_bluetooth_cod(hp), "headphones");
        assert_eq!(classify_bluetooth_cod(sp), "speaker");
        // Major 0x05 (Peripheral), Minor 0x10 (Keyboard), Minor 0x20 (Mouse)
        let kb = (0x05 << 8) | (0x10 << 2);
        let ms = (0x05 << 8) | (0x20 << 2);
        assert_eq!(classify_bluetooth_cod(kb), "keyboard");
        assert_eq!(classify_bluetooth_cod(ms), "mouse");

        let tail = [0x80, 0x00, 0x00, 0x80, 0x5F, 0x9B, 0x34, 0xFB];
        assert!(is_audio_service_uuid(0x0000_110B, 0x0000, 0x1000, &tail));
        assert!(is_audio_service_uuid(0x0000_111E, 0x0000, 0x1000, &tail));
        assert!(!is_audio_service_uuid(0x0000_1124, 0x0000, 0x1000, &tail));
    }

    #[test]
    fn merges_classic_and_winrt_paired_devices_preserving_winrt_id() {
        let classic = vec![sample_dev(
            "classic:AA:BB:CC:DD:EE:FF",
            "Sony XM5",
            "AA:BB:CC:DD:EE:FF",
            "classic",
            true,
            true,
        )];
        let winrt = vec![
            sample_dev(
                "Bluetooth#Bluetooth00-aa:bb:cc:dd:ee:ff",
                "Sony XM5",
                "AA:BB:CC:DD:EE:FF",
                "classic",
                false,
                false,
            ),
            sample_dev(
                "BluetoothLE#BluetoothLE00-11:22:33:44:55:66",
                "MX Master 3S",
                "11:22:33:44:55:66",
                "ble",
                false,
                false,
            ),
        ];

        let merged = merge_paired_lists(classic, winrt);
        assert_eq!(merged.len(), 2);
        assert_eq!(merged[0].name, "Sony XM5");
        assert_eq!(merged[0].id, "Bluetooth#Bluetooth00-aa:bb:cc:dd:ee:ff");
        assert!(merged[0].is_connected);
        assert!(merged[0].can_disconnect);
        assert_eq!(merged[1].name, "MX Master 3S");
        assert_eq!(merged[1].transport, "ble");
    }

    #[test]
    fn filters_discovered_entries_already_present_in_paired() {
        let paired = vec![sample_dev(
            "Bluetooth#1",
            "Cuffie",
            "AA:BB:CC:DD:EE:FF",
            "classic",
            false,
            true,
        )];
        let mut disc = HashMap::new();
        disc.insert(
            "classic:AA:BB:CC:DD:EE:FF".to_string(),
            sample_dev(
                "Bluetooth#1",
                "Cuffie",
                "AA:BB:CC:DD:EE:FF",
                "classic",
                false,
                false,
            ),
        );
        disc.insert(
            "ble:11:22:33:44:55:66".to_string(),
            sample_dev(
                "BluetoothLE#2",
                "Nuovo Mouse",
                "11:22:33:44:55:66",
                "ble",
                false,
                false,
            ),
        );

        let filtered = filter_discovered_against_paired(&disc, &paired);
        assert_eq!(filtered.len(), 1);
        assert_eq!(filtered[0].name, "Nuovo Mouse");
    }

    #[test]
    fn maps_pairing_result_statuses_cleanly() {
        assert!(map_pairing_status_message("Paired").0);
        assert!(map_pairing_status_message("AlreadyPaired").0);
        assert!(!map_pairing_status_message("AuthenticationFailure").0);
        assert!(!map_pairing_status_message("PairingCanceled").0);
    }
}
