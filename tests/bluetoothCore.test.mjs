import assert from "node:assert/strict";
import test from "node:test";
import {
  formatBtTransportBadge,
  isPairingPinValid,
  matchBluetoothBatteryPercent,
  normalizePairingPin,
  splitPairedBluetoothDevices,
} from "../.tmp-tests/src/utils/bluetoothCore.js";

test("splits paired Bluetooth devices by live connection state", () => {
  const res = splitPairedBluetoothDevices([
    {
      id: "1",
      name: "Sony XM5",
      addressHex: "AA:BB:CC:DD:EE:FF",
      transport: "classic",
      deviceKind: "headphones",
      isPaired: true,
      isConnected: true,
      canPair: false,
      canDisconnect: true,
    },
    {
      id: "2",
      name: "MX Master 3S",
      addressHex: "11:22:33:44:55:66",
      transport: "ble",
      deviceKind: "mouse",
      isPaired: true,
      isConnected: false,
      canPair: false,
      canDisconnect: false,
    },
  ]);
  assert.equal(res.connected.length, 1);
  assert.equal(res.connected[0].name, "Sony XM5");
  assert.equal(res.disconnected.length, 1);
  assert.equal(res.disconnected[0].name, "MX Master 3S");
});

test("matches Bluetooth battery percentage case-insensitively", () => {
  const bat = [
    { id: "pnp1", name: "Sony WH-1000XM5", percent: 84, deviceKind: "headphones" },
    { id: "pnp2", name: "MX Master 3S", percent: 45, deviceKind: "mouse" },
  ];
  assert.equal(matchBluetoothBatteryPercent("sony wh-1000xm5", bat), 84);
  assert.equal(matchBluetoothBatteryPercent("WH-1000XM5", bat), 84);
  assert.equal(matchBluetoothBatteryPercent("Unknown Speaker", bat), null);
  assert.equal(matchBluetoothBatteryPercent("MX Master 3S", []), null);
});

test("normalizes and validates custom pairing PIN inputs", () => {
  assert.equal(normalizePairingPin(" 123 456 "), "123456");
  assert.equal(normalizePairingPin("0000"), "0000");
  assert.equal(isPairingPinValid("   "), false);
  assert.equal(isPairingPinValid("1234"), true);
  assert.equal(formatBtTransportBadge("ble"), "BLE");
  assert.equal(formatBtTransportBadge("classic"), "Classic");
});
