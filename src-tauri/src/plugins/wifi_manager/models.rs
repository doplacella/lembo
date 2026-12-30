use serde::{Deserialize, Serialize};
use std::sync::{Arc, Mutex};

pub(super) const ERROR_ACCESS_DENIED: u32 = 5;

pub(super) const DOT11_AUTH_ALGO_80211_OPEN: u32 = 1;
pub(super) const DOT11_AUTH_ALGO_80211_SHARED_KEY: u32 = 2;
pub(super) const DOT11_AUTH_ALGO_WPA: u32 = 3;
pub(super) const DOT11_AUTH_ALGO_WPA_PSK: u32 = 4;
pub(super) const DOT11_AUTH_ALGO_RSNA: u32 = 6;
pub(super) const DOT11_AUTH_ALGO_RSNA_PSK: u32 = 7;
pub(super) const DOT11_AUTH_ALGO_WPA3_ENT_192: u32 = 8;
pub(super) const DOT11_AUTH_ALGO_WPA3_SAE: u32 = 9;
pub(super) const DOT11_AUTH_ALGO_OWE: u32 = 10;
pub(super) const DOT11_AUTH_ALGO_WPA3_ENT: u32 = 11;

pub(super) const DOT11_CIPHER_ALGO_NONE: u32 = 0x00;
pub(super) const DOT11_CIPHER_ALGO_WEP40: u32 = 0x01;
pub(super) const DOT11_CIPHER_ALGO_TKIP: u32 = 0x02;
pub(super) const DOT11_CIPHER_ALGO_CCMP: u32 = 0x04;
pub(super) const DOT11_CIPHER_ALGO_WEP104: u32 = 0x05;
pub(super) const DOT11_CIPHER_ALGO_WEP: u32 = 0x101;

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct WifiNetworkItem {
    pub ssid: String,
    pub ssid_hex: String,
    pub profile_name: String,
    pub signal_quality: u8,
    pub is_connected: bool,
    pub has_profile: bool,
    pub is_secured: bool,
    pub security_kind: String, // "open" | "owe" | "wep" | "wpa" | "wpa2" | "wpa3" | "enterprise"
    pub security_label: String,
    pub phy_label: Option<String>,
    pub auth_algo: u32,
    pub cipher_algo: u32,
    pub bss_type: u32,
    pub connectable: bool,
    pub requires_password: bool,
    pub needs_windows_settings: bool,
}

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct WifiSavedProfile {
    pub name: String,
    pub in_range: bool,
    pub is_connected: bool,
}

#[derive(Debug, Clone, Serialize, PartialEq, Eq, Default)]
#[serde(rename_all = "camelCase")]
pub struct WifiManagerPayload {
    pub adapter_available: bool,
    pub adapter_name: Option<String>,
    pub scanning: bool,
    pub connected: Option<WifiNetworkItem>,
    pub saved_in_range: Vec<WifiNetworkItem>,
    pub available: Vec<WifiNetworkItem>,
    pub saved_out_of_range: Vec<WifiSavedProfile>,
    pub location_denied: bool,
    pub last_error: Option<String>,
    pub last_notice: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WifiConnectInput {
    pub ssid: String,
    pub ssid_hex: Option<String>,
    pub profile_name: Option<String>,
    pub password: Option<String>,
    pub security_kind: String,
    pub auth_algo: u32,
    pub cipher_algo: u32,
    pub bss_type: u32,
    pub has_profile: bool,
    pub auto_connect: Option<bool>,
}

pub struct WifiManagerState {
    pub payload: Arc<Mutex<WifiManagerPayload>>,
}

pub(super) struct WlanProfileSpec<'a> {
    pub(super) ssid_hex: &'a str,
    pub(super) ssid_display: &'a str,
    pub(super) profile_name: &'a str,
    pub(super) security_kind: &'a str,
    pub(super) auth_algo: u32,
    pub(super) cipher_algo: u32,
    pub(super) password: Option<&'a str>,
    pub(super) auto_connect: bool,
}
