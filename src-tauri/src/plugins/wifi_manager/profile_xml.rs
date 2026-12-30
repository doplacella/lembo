use super::models::{
    WifiNetworkItem, WifiSavedProfile, WlanProfileSpec, DOT11_AUTH_ALGO_80211_OPEN,
    DOT11_AUTH_ALGO_80211_SHARED_KEY, DOT11_AUTH_ALGO_OWE, DOT11_AUTH_ALGO_RSNA,
    DOT11_AUTH_ALGO_RSNA_PSK, DOT11_AUTH_ALGO_WPA, DOT11_AUTH_ALGO_WPA3_ENT,
    DOT11_AUTH_ALGO_WPA3_ENT_192, DOT11_AUTH_ALGO_WPA3_SAE, DOT11_AUTH_ALGO_WPA_PSK,
    DOT11_CIPHER_ALGO_CCMP, DOT11_CIPHER_ALGO_NONE, DOT11_CIPHER_ALGO_TKIP, DOT11_CIPHER_ALGO_WEP,
    DOT11_CIPHER_ALGO_WEP104, DOT11_CIPHER_ALGO_WEP40, ERROR_ACCESS_DENIED,
};
use std::collections::{HashMap, HashSet};
use std::fmt::Write;

pub(super) fn ssid_bytes_to_string(bytes: &[u8]) -> String {
    String::from_utf8_lossy(bytes).to_string()
}

pub(super) fn ssid_to_upper_hex(bytes: &[u8]) -> String {
    let mut out = String::with_capacity(bytes.len() * 2);
    for b in bytes {
        let _ = write!(&mut out, "{b:02X}");
    }
    out
}

pub(super) fn normalize_ssid_hex(raw_hex: Option<&str>, ssid_fallback: &str) -> String {
    if let Some(h) = raw_hex {
        let cleaned: String = h.chars().filter(|c| c.is_ascii_hexdigit()).collect();
        if !cleaned.is_empty() && cleaned.len().is_multiple_of(2) && cleaned.len() <= 64 {
            return cleaned.to_ascii_uppercase();
        }
    }
    let bytes = ssid_fallback.as_bytes();
    let capped = &bytes[..bytes.len().min(32)];
    ssid_to_upper_hex(capped)
}

pub(super) fn escape_xml(raw: &str) -> String {
    let mut out = String::with_capacity(raw.len());
    for ch in raw.chars() {
        match ch {
            '&' => out.push_str("&amp;"),
            '<' => out.push_str("&lt;"),
            '>' => out.push_str("&gt;"),
            '"' => out.push_str("&quot;"),
            '\'' => out.push_str("&apos;"),
            _ => out.push(ch),
        }
    }
    out
}

pub(super) fn is_wep_cipher(cipher_algo: u32) -> bool {
    matches!(
        cipher_algo,
        DOT11_CIPHER_ALGO_WEP40 | DOT11_CIPHER_ALGO_WEP104 | DOT11_CIPHER_ALGO_WEP
    )
}

pub(super) fn classify_wifi_security(
    security_enabled: bool,
    auth_algo: u32,
    cipher_algo: u32,
) -> (&'static str, &'static str, bool, bool) {
    let is_open_no_cipher =
        auth_algo == DOT11_AUTH_ALGO_80211_OPEN && cipher_algo == DOT11_CIPHER_ALGO_NONE;
    if !security_enabled || is_open_no_cipher {
        return ("open", "Aperta", false, false);
    }
    match auth_algo {
        DOT11_AUTH_ALGO_OWE => ("owe", "Enhanced Open", false, false),
        DOT11_AUTH_ALGO_WPA3_SAE => ("wpa3", "WPA3", true, false),
        DOT11_AUTH_ALGO_RSNA_PSK => ("wpa2", "WPA2", true, false),
        DOT11_AUTH_ALGO_WPA_PSK => ("wpa", "WPA", true, false),
        DOT11_AUTH_ALGO_WPA
        | DOT11_AUTH_ALGO_RSNA
        | DOT11_AUTH_ALGO_WPA3_ENT_192
        | DOT11_AUTH_ALGO_WPA3_ENT => ("enterprise", "802.1X", false, true),
        DOT11_AUTH_ALGO_80211_OPEN | DOT11_AUTH_ALGO_80211_SHARED_KEY
            if is_wep_cipher(cipher_algo) =>
        {
            ("wep", "WEP", true, false)
        }
        _ => ("wpa2", "WPA2", true, false),
    }
}

pub(super) fn classify_phy_label(phy_types: &[u32]) -> Option<&'static str> {
    let mut best_rank: u8 = 0;
    let mut best_label: Option<&'static str> = None;
    for &p in phy_types {
        let (rank, label) = match p {
            11 => (4, "Wi-Fi 7"),
            10 => (3, "Wi-Fi 6"),
            8 => (2, "Wi-Fi 5"),
            7 => (1, "Wi-Fi 4"),
            _ => (0, ""),
        };
        if rank > best_rank {
            best_rank = rank;
            best_label = Some(label);
        }
    }
    best_label
}

pub(super) fn is_valid_hex_key(raw: &str, expected_len: usize) -> bool {
    raw.len() == expected_len && raw.bytes().all(|b| b.is_ascii_hexdigit())
}

pub(super) fn validate_wifi_password(security_kind: &str, password: &str) -> Result<bool, String> {
    match security_kind {
        "open" | "owe" => Ok(false),
        "enterprise" => {
            Err("Le reti aziendali 802.1X vanno configurate dalle Impostazioni di Windows.".into())
        }
        "wep" => {
            let len = password.len();
            if len == 5 || len == 13 {
                Ok(false)
            } else if is_valid_hex_key(password, 10) || is_valid_hex_key(password, 26) {
                Ok(true)
            } else {
                Err("Chiave WEP non valida (5/13 caratteri oppure 10/26 cifre hex).".into())
            }
        }
        _ => {
            if is_valid_hex_key(password, 64) {
                Ok(true)
            } else if (8..=63).contains(&password.len()) {
                Ok(false)
            } else {
                Err("La password Wi-Fi deve contenere tra 8 e 63 caratteri.".into())
            }
        }
    }
}

pub(super) fn build_wlan_profile_xml(spec: &WlanProfileSpec<'_>) -> Result<String, String> {
    let name_esc = escape_xml(spec.profile_name);
    let ssid_esc = escape_xml(spec.ssid_display);
    let conn_mode = if spec.auto_connect { "auto" } else { "manual" };

    let security_xml = match spec.security_kind {
        "open" => concat!(
            "<authentication>open</authentication>",
            "<encryption>none</encryption>",
            "<useOneX>false</useOneX>",
        )
        .to_string(),
        "owe" => concat!(
            "<authentication>OWE</authentication>",
            "<encryption>AES</encryption>",
            "<useOneX>false</useOneX>",
        )
        .to_string(),
        "wep" => {
            let pwd = spec.password.unwrap_or("");
            let _is_hex = validate_wifi_password("wep", pwd)?;
            let auth = if spec.auth_algo == DOT11_AUTH_ALGO_80211_SHARED_KEY {
                "shared"
            } else {
                "open"
            };
            let pwd_esc = escape_xml(pwd);
            format!(
                "<authentication>{auth}</authentication>\
                 <encryption>WEP</encryption>\
                 <useOneX>false</useOneX>\
                 <sharedKey>\
                   <keyType>networkKey</keyType>\
                   <protected>false</protected>\
                   <keyMaterial>{pwd_esc}</keyMaterial>\
                 </sharedKey>"
            )
        }
        "wpa" => {
            let pwd = spec.password.unwrap_or("");
            let is_hex = validate_wifi_password("wpa", pwd)?;
            let enc = if spec.cipher_algo == DOT11_CIPHER_ALGO_CCMP {
                "AES"
            } else {
                "TKIP"
            };
            let key_type = if is_hex { "networkKey" } else { "passPhrase" };
            let pwd_esc = escape_xml(pwd);
            format!(
                "<authentication>WPAPSK</authentication>\
                 <encryption>{enc}</encryption>\
                 <useOneX>false</useOneX>\
                 <sharedKey>\
                   <keyType>{key_type}</keyType>\
                   <protected>false</protected>\
                   <keyMaterial>{pwd_esc}</keyMaterial>\
                 </sharedKey>"
            )
        }
        "wpa3" => {
            let pwd = spec.password.unwrap_or("");
            let is_hex = validate_wifi_password("wpa3", pwd)?;
            let key_type = if is_hex { "networkKey" } else { "passPhrase" };
            let pwd_esc = escape_xml(pwd);
            format!(
                "<authentication>WPA3SAE</authentication>\
                 <encryption>AES</encryption>\
                 <useOneX>false</useOneX>\
                 <sharedKey>\
                   <keyType>{key_type}</keyType>\
                   <protected>false</protected>\
                   <keyMaterial>{pwd_esc}</keyMaterial>\
                 </sharedKey>"
            )
        }
        "enterprise" => {
            return Err(
                "Le reti aziendali 802.1X vanno configurate dalle Impostazioni di Windows.".into(),
            );
        }
        _ => {
            let pwd = spec.password.unwrap_or("");
            let is_hex = validate_wifi_password("wpa2", pwd)?;
            let enc = if spec.cipher_algo == DOT11_CIPHER_ALGO_TKIP {
                "TKIP"
            } else {
                "AES"
            };
            let key_type = if is_hex { "networkKey" } else { "passPhrase" };
            let pwd_esc = escape_xml(pwd);
            format!(
                "<authentication>WPA2PSK</authentication>\
                 <encryption>{enc}</encryption>\
                 <useOneX>false</useOneX>\
                 <sharedKey>\
                   <keyType>{key_type}</keyType>\
                   <protected>false</protected>\
                   <keyMaterial>{pwd_esc}</keyMaterial>\
                 </sharedKey>"
            )
        }
    };

    Ok(format!(
        "<?xml version=\"1.0\"?>\
         <WLANProfile xmlns=\"http://www.microsoft.com/networking/WLAN/profile/v1\">\
           <name>{name_esc}</name>\
           <SSIDConfig>\
             <SSID>\
               <hex>{}</hex>\
               <name>{ssid_esc}</name>\
             </SSID>\
           </SSIDConfig>\
           <connectionType>ESS</connectionType>\
           <connectionMode>{conn_mode}</connectionMode>\
           <MSM>\
             <security>\
               <authEncryption>{security_xml}</authEncryption>\
             </security>\
           </MSM>\
         </WLANProfile>",
        spec.ssid_hex
    ))
}

pub(super) fn should_replace_network(
    existing: &WifiNetworkItem,
    candidate: &WifiNetworkItem,
) -> bool {
    if candidate.is_connected != existing.is_connected {
        return candidate.is_connected;
    }
    if candidate.has_profile != existing.has_profile {
        return candidate.has_profile;
    }
    candidate.signal_quality > existing.signal_quality
}

pub(super) fn sort_networks(items: &mut [WifiNetworkItem]) {
    items.sort_by(|a, b| {
        b.signal_quality.cmp(&a.signal_quality).then_with(|| {
            a.ssid
                .to_ascii_lowercase()
                .cmp(&b.ssid.to_ascii_lowercase())
        })
    });
}

pub(super) fn merge_networks_and_profiles(
    raw_networks: Vec<WifiNetworkItem>,
    saved_profile_names: Vec<String>,
) -> (
    Option<WifiNetworkItem>,
    Vec<WifiNetworkItem>,
    Vec<WifiNetworkItem>,
    Vec<WifiSavedProfile>,
) {
    let mut dedup: HashMap<String, WifiNetworkItem> = HashMap::new();
    for item in raw_networks {
        if item.ssid.trim().is_empty() {
            continue;
        }
        match dedup.get(&item.ssid) {
            Some(existing) => {
                if should_replace_network(existing, &item) {
                    let mut next = item;
                    if next.profile_name.is_empty() && !existing.profile_name.is_empty() {
                        next.profile_name = existing.profile_name.clone();
                        next.has_profile = true;
                    }
                    dedup.insert(next.ssid.clone(), next);
                } else if existing.profile_name.is_empty() && !item.profile_name.is_empty() {
                    if let Some(entry) = dedup.get_mut(&item.ssid) {
                        entry.profile_name = item.profile_name;
                        entry.has_profile = true;
                    }
                }
            }
            None => {
                dedup.insert(item.ssid.clone(), item);
            }
        }
    }

    let mut connected: Option<WifiNetworkItem> = None;
    let mut saved_in_range: Vec<WifiNetworkItem> = Vec::new();
    let mut available: Vec<WifiNetworkItem> = Vec::new();
    let mut in_range_profiles: HashSet<String> = HashSet::new();

    for item in dedup.into_values() {
        if item.has_profile && !item.profile_name.is_empty() {
            in_range_profiles.insert(item.profile_name.to_ascii_lowercase());
        }
        if item.is_connected {
            if connected.is_none() {
                connected = Some(item);
            } else if item.has_profile {
                saved_in_range.push(item);
            } else {
                available.push(item);
            }
        } else if item.has_profile {
            saved_in_range.push(item);
        } else {
            available.push(item);
        }
    }

    sort_networks(&mut saved_in_range);
    sort_networks(&mut available);

    let mut seen_out: HashSet<String> = HashSet::new();
    let mut saved_out_of_range: Vec<WifiSavedProfile> = Vec::new();
    for name in saved_profile_names {
        let trimmed = name.trim();
        if trimmed.is_empty() {
            continue;
        }
        let lower = trimmed.to_ascii_lowercase();
        if in_range_profiles.contains(&lower) || !seen_out.insert(lower) {
            continue;
        }
        saved_out_of_range.push(WifiSavedProfile {
            name: trimmed.to_string(),
            in_range: false,
            is_connected: false,
        });
    }
    saved_out_of_range.sort_by_key(|a| a.name.to_ascii_lowercase());

    (connected, saved_in_range, available, saved_out_of_range)
}

pub(super) fn format_wlan_error(code: u32, action: &str) -> (bool, String) {
    if code == ERROR_ACCESS_DENIED {
        return (
            true,
            "Windows richiede il permesso Posizione per le app desktop per gestire le reti Wi-Fi."
                .to_string(),
        );
    }
    let msg = match code {
        1168 => format!("{action}: profilo o rete non trovata."),
        1206 => format!("{action}: formato profilo non accettato dal driver Wi-Fi."),
        160 => format!("{action}: parametri non validi (codice 160)."),
        5023 => format!("{action}: interfaccia Wi-Fi non pronta o disattivata."),
        _ => format!("{action} non riuscito (codice Windows {code})."),
    };
    (false, msg)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample_net(
        ssid: &str,
        signal: u8,
        connected: bool,
        has_profile: bool,
        profile_name: &str,
    ) -> WifiNetworkItem {
        WifiNetworkItem {
            ssid: ssid.to_string(),
            ssid_hex: ssid_to_upper_hex(ssid.as_bytes()),
            profile_name: profile_name.to_string(),
            signal_quality: signal,
            is_connected: connected,
            has_profile,
            is_secured: true,
            security_kind: "wpa2".to_string(),
            security_label: "WPA2".to_string(),
            phy_label: Some("Wi-Fi 6".to_string()),
            auth_algo: DOT11_AUTH_ALGO_RSNA_PSK,
            cipher_algo: DOT11_CIPHER_ALGO_CCMP,
            bss_type: 1,
            connectable: true,
            requires_password: !has_profile,
            needs_windows_settings: false,
        }
    }

    #[test]
    fn encodes_ssid_hex_and_escapes_xml_characters() {
        assert_eq!(ssid_to_upper_hex(b"Casa"), "43617361");
        assert_eq!(normalize_ssid_hex(Some("43 61 73 61"), "X"), "43617361");
        assert_eq!(normalize_ssid_hex(None, "A&B"), "412642");
        assert_eq!(
            escape_xml("A&B<C>\"D\"'E'"),
            "A&amp;B&lt;C&gt;&quot;D&quot;&apos;E&apos;"
        );
    }

    #[test]
    fn classifies_wifi_security_and_phy_generations() {
        assert_eq!(
            classify_wifi_security(false, DOT11_AUTH_ALGO_80211_OPEN, 0),
            ("open", "Aperta", false, false)
        );
        assert_eq!(
            classify_wifi_security(true, DOT11_AUTH_ALGO_OWE, DOT11_CIPHER_ALGO_CCMP),
            ("owe", "Enhanced Open", false, false)
        );
        assert_eq!(
            classify_wifi_security(true, DOT11_AUTH_ALGO_WPA3_SAE, DOT11_CIPHER_ALGO_CCMP),
            ("wpa3", "WPA3", true, false)
        );
        assert_eq!(
            classify_wifi_security(true, DOT11_AUTH_ALGO_RSNA, DOT11_CIPHER_ALGO_CCMP),
            ("enterprise", "802.1X", false, true)
        );
        assert_eq!(classify_phy_label(&[7, 10, 8]), Some("Wi-Fi 6"));
        assert_eq!(classify_phy_label(&[8, 11]), Some("Wi-Fi 7"));
        assert_eq!(classify_phy_label(&[4, 6]), None);
    }

    #[test]
    fn validates_passwords_and_generates_escaped_profile_xml() {
        assert!(validate_wifi_password("wpa2", "short").is_err());
        assert_eq!(validate_wifi_password("wpa2", "supersecret"), Ok(false));
        let hex64 = "a".repeat(64);
        assert_eq!(validate_wifi_password("wpa2", &hex64), Ok(true));
        assert!(validate_wifi_password("wep", "123").is_err());
        assert_eq!(validate_wifi_password("wep", "12345"), Ok(false));

        let open_spec = WlanProfileSpec {
            ssid_hex: "436166C3A9",
            ssid_display: "Cafe&Bar",
            profile_name: "Cafe&Bar",
            security_kind: "open",
            auth_algo: DOT11_AUTH_ALGO_80211_OPEN,
            cipher_algo: DOT11_CIPHER_ALGO_NONE,
            password: None,
            auto_connect: false,
        };
        let open_xml = build_wlan_profile_xml(&open_spec).unwrap();
        assert!(open_xml.contains("<name>Cafe&amp;Bar</name>"));
        assert!(open_xml.contains("<authentication>open</authentication>"));
        assert!(open_xml.contains("<connectionMode>manual</connectionMode>"));
        assert!(!open_xml.contains("<sharedKey>"));

        let wpa3_spec = WlanProfileSpec {
            ssid_hex: "486F6D65",
            ssid_display: "Home",
            profile_name: "Home",
            security_kind: "wpa3",
            auth_algo: DOT11_AUTH_ALGO_WPA3_SAE,
            cipher_algo: DOT11_CIPHER_ALGO_CCMP,
            password: Some("P@ss<word>1"),
            auto_connect: true,
        };
        let wpa3_xml = build_wlan_profile_xml(&wpa3_spec).unwrap();
        assert!(wpa3_xml.contains("<authentication>WPA3SAE</authentication>"));
        assert!(wpa3_xml.contains("<keyMaterial>P@ss&lt;word&gt;1</keyMaterial>"));
    }

    #[test]
    fn merges_and_sorts_connected_saved_available_and_out_of_range_profiles() {
        let raw = vec![
            sample_net("Office", 62, false, false, ""),
            sample_net("Office", 88, false, true, "Office"),
            sample_net("Home-5G", 76, true, true, "Home-5G"),
            sample_net("Cafe", 40, false, false, ""),
            sample_net("Neighbor", 91, false, false, ""),
        ];
        let saved = vec![
            "Home-5G".to_string(),
            "Office".to_string(),
            "Travel".to_string(),
        ];

        let (conn, in_range, avail, out_range) = merge_networks_and_profiles(raw, saved);
        assert_eq!(conn.as_ref().map(|n| n.ssid.as_str()), Some("Home-5G"));
        assert_eq!(in_range.len(), 1);
        assert_eq!(in_range[0].ssid, "Office");
        assert_eq!(in_range[0].signal_quality, 88);
        assert_eq!(avail.len(), 2);
        assert_eq!(avail[0].ssid, "Neighbor");
        assert_eq!(avail[1].ssid, "Cafe");
        assert_eq!(out_range.len(), 1);
        assert_eq!(out_range[0].name, "Travel");
    }

    #[test]
    fn maps_access_denied_to_location_permission_flag() {
        let (denied, msg) = format_wlan_error(ERROR_ACCESS_DENIED, "Scansione");
        assert!(denied);
        assert!(msg.contains("Posizione"));
        let (other_denied, _) = format_wlan_error(1168, "Profilo");
        assert!(!other_denied);
    }
}
