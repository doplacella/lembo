import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  ULTRA_SIDE_ORDER,
  ULTRA_EXTENDED_SIDE_ORDER,
  getDefaultUltraSideOrder,
  partitionUltraSidePills,
  sanitizeUltraPillLayout,
  resolveUltraSidePills,
  materializeUltraPillLayout,
  applyVisibleUltraPillReorder,
} = require("../.tmp-tests/src/utils/ultraLayout.js");

test("empty active list returns empty sides", () => {
  assert.deepEqual(partitionUltraSidePills([]), { left: [], right: [] });
});

test("all 7 pills balance around centered privacy LEDs with canonical ordering", () => {
  const res = partitionUltraSidePills(ULTRA_SIDE_ORDER, true);
  assert.deepEqual(res.left, ["media", "pomodoro", "weather", "whatsapp"]);
  assert.deepEqual(res.right, ["mail", "calendar", "battery"]);
});

test("single-sided subsets are split to both sides", () => {
  assert.deepEqual(partitionUltraSidePills(["media", "pomodoro"], true), {
    left: ["media"],
    right: ["pomodoro"],
  });
  assert.deepEqual(partitionUltraSidePills(["mail", "whatsapp", "battery"], true), {
    left: ["whatsapp", "battery"],
    right: ["mail"],
  });
});

test("deduplicates repeated IDs and respects preview mode without expand button", () => {
  const res = partitionUltraSidePills(["mail", "mail", "media", "calendar"], false);
  assert.deepEqual(res.left, ["media"]);
  assert.deepEqual(res.right, ["mail", "calendar"]);
});

test("default side order keeps left-preferred pills before right-preferred pills", () => {
  assert.ok(getDefaultUltraSideOrder("media") < getDefaultUltraSideOrder("mail"));
  assert.ok(getDefaultUltraSideOrder("weather") < getDefaultUltraSideOrder("battery"));
});

test("sanitizes custom pill layout removing duplicates and unknown IDs", () => {
  assert.equal(sanitizeUltraPillLayout(null), null);
  assert.equal(sanitizeUltraPillLayout({ left: [], right: [] }), null);
  const san = sanitizeUltraPillLayout({
    left: ["battery", "battery", "unknown"],
    right: ["media", "battery"],
  });
  assert.ok(san);
  assert.equal(san.left[0], "battery");
  assert.equal(san.right[0], "media");
  const all = [...san.left, ...san.right];
  assert.equal(all.length, ULTRA_EXTENDED_SIDE_ORDER.length);
  assert.equal(new Set(all).size, ULTRA_EXTENDED_SIDE_ORDER.length);
});

test("resolveUltraSidePills respects custom layout and falls back when null", () => {
  const autoRes = resolveUltraSidePills(ULTRA_SIDE_ORDER, true, null);
  assert.deepEqual(autoRes, partitionUltraSidePills(ULTRA_SIDE_ORDER, true));

  const custom = sanitizeUltraPillLayout({
    left: ["mail", "weather"],
    right: ["media", "pomodoro"],
  });
  const res = resolveUltraSidePills(["media", "weather", "mail"], true, custom);
  assert.deepEqual(res.left, ["mail", "weather"]);
  assert.deepEqual(res.right, ["media"]);
});

test("applyVisibleUltraPillReorder moves pill across privacy while preserving hidden pills", () => {
  const active = ["media", "weather", "mail"];
  const base = materializeUltraPillLayout(active, true, null);
  const reordered = applyVisibleUltraPillReorder(
    base,
    active,
    true,
    ["weather"],
    ["media", "mail"]
  );
  const visibleNow = resolveUltraSidePills(active, true, reordered);
  assert.deepEqual(visibleNow.left, ["weather"]);
  assert.deepEqual(visibleNow.right, ["media", "mail"]);
  assert.ok(
    [...reordered.left, ...reordered.right].includes("downloads"),
    "Hidden downloads pill must be preserved in full layout"
  );
});
