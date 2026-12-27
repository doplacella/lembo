import assert from "node:assert/strict";
import test from "node:test";
import {
  buildLocalCoverUrl,
  buildLocalStreamUrl,
  computeDragReorderIds,
  computeReorderIds,
  cycleRepeatMode,
  isSupportedLocalAudioPath,
  normalizeRepeatMode,
  parseTrackFromFilename,
  pickNextTrackIndex,
  resolveLocalPrevAction,
} from "../.tmp-tests/src/utils/localMediaCore.js";

test("filters supported WebView2 audio file extensions", () => {
  assert.equal(isSupportedLocalAudioPath("C:\\Music\\song.MP3"), true);
  assert.equal(isSupportedLocalAudioPath("/home/u/track.flac"), true);
  assert.equal(isSupportedLocalAudioPath("C:\\Music\\clip.m4a"), true);
  assert.equal(isSupportedLocalAudioPath("C:\\Music\\movie.mkv"), false);
  assert.equal(isSupportedLocalAudioPath("C:\\Music\\legacy.wma"), false);
  assert.equal(isSupportedLocalAudioPath("C:\\Music\\README"), false);
});

test("parses artist and title fallback from filenames", () => {
  assert.deepEqual(parseTrackFromFilename("C:\\Music\\Queen - Bohemian Rhapsody.mp3"), {
    title: "Bohemian Rhapsody",
    artist: "Queen",
  });
  assert.deepEqual(parseTrackFromFilename("Artist – Song.flac"), {
    title: "Song",
    artist: "Artist",
  });
  assert.deepEqual(parseTrackFromFilename("Memo.wav"), {
    title: "Memo",
    artist: "",
  });
});

test("picks next track respecting shuffle and repeat modes", () => {
  assert.equal(pickNextTrackIndex(0, 0, false, "all"), null);
  assert.equal(pickNextTrackIndex(3, 0, false, "off"), 1);
  assert.equal(pickNextTrackIndex(3, 2, false, "off"), null);
  assert.equal(pickNextTrackIndex(3, 2, false, "all"), 0);
  const shuffled = pickNextTrackIndex(4, 1, true, "off", 0.0);
  assert.notEqual(shuffled, 1);
  assert.equal(shuffled, 2);
});

test("resolves prev action with 3s restart rule", () => {
  assert.deepEqual(resolveLocalPrevAction(3500, 3, 2, "off"), { type: "restart" });
  assert.deepEqual(resolveLocalPrevAction(1200, 3, 2, "off"), { type: "track", index: 1 });
  assert.deepEqual(resolveLocalPrevAction(500, 3, 0, "all"), { type: "track", index: 2 });
  assert.deepEqual(resolveLocalPrevAction(500, 3, 0, "off"), { type: "restart" });
});

test("normalizes repeat modes, reorders queue, and builds loopback URLs", () => {
  assert.equal(normalizeRepeatMode("one"), "one");
  assert.equal(normalizeRepeatMode("bad"), "off");
  assert.equal(cycleRepeatMode("off"), "all");
  assert.equal(cycleRepeatMode("all"), "one");
  assert.equal(cycleRepeatMode("one"), "off");
  assert.deepEqual(computeReorderIds(["a", "b", "c"], "b", -1), ["b", "a", "c"]);
  assert.deepEqual(computeReorderIds(["a", "b", "c"], "a", -1), ["a", "b", "c"]);
  assert.equal(
    buildLocalStreamUrl("http://127.0.0.1:4100/", "tok123", "0123456789abcdef"),
    "http://127.0.0.1:4100/stream/0123456789abcdef?tok=tok123"
  );
  assert.equal(
    buildLocalCoverUrl("http://127.0.0.1:4100", "tok123", "0123456789abcdef"),
    "http://127.0.0.1:4100/cover/0123456789abcdef?tok=tok123"
  );
});

test("reorders queue by drag target without dropping items", () => {
  const base = ["a", "b", "c", "d"];
  assert.deepEqual(computeDragReorderIds(base, "a", "c"), ["b", "c", "a", "d"]);
  assert.deepEqual(computeDragReorderIds(base, "d", "b"), ["a", "d", "b", "c"]);
  assert.equal(computeDragReorderIds(base, "b", "b"), base);
  assert.equal(computeDragReorderIds(base, "x", "b"), base);
  assert.equal(computeDragReorderIds(base, "b", "y"), base);
  assert.deepEqual(base, ["a", "b", "c", "d"]);
});
