import assert from "node:assert/strict";
import test from "node:test";
import {
  cleanDownloadDisplayName,
  filterDownloadsByQuery,
  formatDownloadBytes,
  formatDownloadSpeed,
  isTempDownloadFileName,
  summarizeActiveDownloads,
} from "../.tmp-tests/src/utils/downloadsCore.js";

test("recognizes supported temporary download extensions and strips suffix", () => {
  assert.equal(isTempDownloadFileName("archive.zip.crdownload"), true);
  assert.equal(isTempDownloadFileName("movie.mkv.PART"), true);
  assert.equal(isTempDownloadFileName("setup.exe.opdownload"), true);
  assert.equal(isTempDownloadFileName("pkg.dmg.download"), true);
  assert.equal(isTempDownloadFileName("notes.tmp"), false);
  assert.equal(isTempDownloadFileName("report.pdf"), false);

  assert.equal(cleanDownloadDisplayName("archive.zip.crdownload"), "archive.zip");
  assert.equal(cleanDownloadDisplayName("movie.mkv.PART"), "movie.mkv");
  assert.equal(cleanDownloadDisplayName("report.pdf"), "report.pdf");
});

test("formats byte sizes and transfer speeds cleanly", () => {
  assert.equal(formatDownloadBytes(0), "0 B");
  assert.equal(formatDownloadBytes(-5), "0 B");
  assert.equal(formatDownloadBytes(512), "512 B");
  assert.equal(formatDownloadBytes(1536), "1.5 KB");
  assert.equal(formatDownloadBytes(120 * 1024 * 1024), "120 MB");
  assert.equal(formatDownloadBytes(2.5 * 1024 * 1024 * 1024), "2.5 GB");
  assert.equal(formatDownloadSpeed(0), "");
  assert.equal(formatDownloadSpeed(2 * 1024 * 1024), "2.0 MB/s");
});

test("summarizes active downloads and detects all-stalled state", () => {
  assert.deepEqual(summarizeActiveDownloads([]), {
    count: 0,
    totalBytes: 0,
    totalSpeedBps: 0,
    allStalled: false,
  });

  assert.deepEqual(
    summarizeActiveDownloads([
      { bytesDownloaded: 1024, bytesPerSec: 500, isStalled: false },
      { bytesDownloaded: 2048, bytesPerSec: 999, isStalled: true },
    ]),
    { count: 2, totalBytes: 3072, totalSpeedBps: 500, allStalled: false }
  );

  assert.deepEqual(
    summarizeActiveDownloads([
      { bytesDownloaded: 4096, bytesPerSec: 0, isStalled: true },
    ]),
    { count: 1, totalBytes: 4096, totalSpeedBps: 0, allStalled: true }
  );
});

test("filters active and completed downloads by search query", () => {
  const items = [
    { displayName: "Ubuntu.iso" },
    { name: "Invoice_2026.pdf" },
  ];
  assert.equal(filterDownloadsByQuery(items, "").length, 2);
  assert.deepEqual(filterDownloadsByQuery(items, "ubuntu"), [
    { displayName: "Ubuntu.iso" },
  ]);
  assert.deepEqual(filterDownloadsByQuery(items, "invoice"), [
    { name: "Invoice_2026.pdf" },
  ]);
});
