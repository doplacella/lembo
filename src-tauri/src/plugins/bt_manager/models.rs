use serde::Serialize;
use std::collections::HashMap;
use std::sync::atomic::AtomicU64;
use std::sync::{Arc, Condvar, Mutex};

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct BluetoothManagedDevice {
    pub id: String,
    pub name: String,
    pub address_hex: String,
    pub transport: String, // "classic" | "ble"
    pub device_kind: String,
    pub is_paired: bool,
    pub is_connected: bool,
    pub can_pair: bool,
    pub can_disconnect: bool,
}

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct BluetoothPairingPrompt {
    pub request_id: u64,
    pub device_id: String,
    pub device_name: String,
    pub kind: String, // "confirmOnly" | "displayPin" | "providePin" | "confirmPinMatch"
    pub pin: Option<String>,
}

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct BluetoothPairingResultPayload {
    pub request_id: u64,
    pub device_id: String,
    pub success: bool,
    pub status: String,
    pub message: String,
}

#[derive(Debug, Clone, Serialize, PartialEq, Eq, Default)]
#[serde(rename_all = "camelCase")]
pub struct BluetoothManagerPayload {
    pub scanning: bool,
    pub paired: Vec<BluetoothManagedDevice>,
    pub discovered: Vec<BluetoothManagedDevice>,
    pub active_pairing: Option<BluetoothPairingPrompt>,
    pub last_error: Option<String>,
}

pub(super) type PairingResponder = Arc<(Mutex<Option<(bool, String)>>, Condvar)>;

pub(super) struct ActivePairingSession {
    pub(super) request_id: u64,
    pub(super) responder: PairingResponder,
}

pub struct BtManagerState {
    pub payload: Arc<Mutex<BluetoothManagerPayload>>,
    pub(super) discovered_map: Arc<Mutex<HashMap<String, BluetoothManagedDevice>>>,
    pub(super) active_pairing: Arc<Mutex<Option<ActivePairingSession>>>,
    pub(super) next_request_id: AtomicU64,
    #[cfg(windows)]
    pub(super) watcher: Mutex<Option<super::win_winrt::ActiveWatcherHandle>>,
}
