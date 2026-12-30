import assert from "node:assert/strict";
import test from "node:test";
import {
  buildDownloadPillFrames,
  buildDownloadPillTooltipDetail,
  cleanDownloadDisplayName,
  computeDownloadPercent,
  estimateDownloadEtaSeconds,
  filterDownloadsByQuery,
  formatDownloadEta,
  formatDownloadBytes,
  formatDownloadPair,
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
    expectedTotalBytes: null,
    percent: null,
    totalSpeedBps: 0,
    allStalled: false,
  });

  assert.deepEqual(
    summarizeActiveDownloads([
      { bytesDownloaded: 1024, bytesPerSec: 500, isStalled: false },
      { bytesDownloaded: 2048, bytesPerSec: 999, isStalled: true },
    ]),
    {
      count: 2,
      totalBytes: 3072,
      expectedTotalBytes: null,
      percent: null,
      totalSpeedBps: 500,
      allStalled: false,
    }
  );

  assert.deepEqual(
    summarizeActiveDownloads([
      { bytesDownloaded: 4096, bytesPerSec: 0, isStalled: true },
    ]),
    {
      count: 1,
      totalBytes: 4096,
      expectedTotalBytes: null,
      percent: null,
      totalSpeedBps: 0,
      allStalled: true,
    }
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

test("computes clamped percentages only for valid totalBytes", () => {
  assert.equal(computeDownloadPercent(50, null), null);
  assert.equal(computeDownloadPercent(50, 0), null);
  assert.equal(computeDownloadPercent(250, 1000), 25);
  assert.equal(computeDownloadPercent(1200, 1000), null);
  assert.equal(computeDownloadPercent(-5, 1000), 0);
});

test("computes weighted summary percent only when every active download has totalBytes", () => {
  assert.deepEqual(
    summarizeActiveDownloads([
      { bytesDownloaded: 250, totalBytes: 1000, bytesPerSec: 100, isStalled: false },
      { bytesDownloaded: 750, totalBytes: 1000, bytesPerSec: 200, isStalled: false },
    ]),
    {
      count: 2,
      totalBytes: 1000,
      expectedTotalBytes: 2000,
      percent: 50,
      totalSpeedBps: 300,
      allStalled: false,
    }
  );

  const partial = summarizeActiveDownloads([
    { bytesDownloaded: 500, totalBytes: 1000, bytesPerSec: 100, isStalled: false },
    { bytesDownloaded: 300, totalBytes: null, bytesPerSec: 50, isStalled: false },
  ]);
  assert.equal(partial.expectedTotalBytes, null);
  assert.equal(partial.percent, null);
});

test("estimates and formats download ETA cleanly", () => {
  assert.equal(estimateDownloadEtaSeconds(500, 1500, 250, false), 4);
  assert.equal(estimateDownloadEtaSeconds(500, 1500, 250, true), null);
  assert.equal(estimateDownloadEtaSeconds(500, null, 250, false), null);
  assert.equal(estimateDownloadEtaSeconds(500, 1500, 0, false), null);
  assert.equal(estimateDownloadEtaSeconds(1500, 1500, 250, false), 0);

  assert.equal(formatDownloadEta(null), "");
  assert.equal(formatDownloadEta(0), "");
  assert.equal(formatDownloadEta(45), "45s");
  assert.equal(formatDownloadEta(125), "2m 05s");
  assert.equal(formatDownloadEta(3900), "1h 05m");
});

test("formats compact downloaded/total pairs and pill rotation frames", () => {
  assert.equal(
    formatDownloadPair(1.2 * 1024 ** 3, 2.8 * 1024 ** 3),
    "1.2 / 2.8 GB"
  );
  assert.equal(
    formatDownloadPair(450 * 1024 ** 2, 2.8 * 1024 ** 3),
    "450 MB / 2.8 GB"
  );

  const activeKnown = {
    totalBytes: 1.2 * 1024 ** 3,
    expectedTotalBytes: 2.8 * 1024 ** 3,
    percent: 43,
    totalSpeedBps: 12.4 * 1024 ** 2,
    allStalled: false,
  };
  assert.deepEqual(buildDownloadPillFrames(activeKnown), [
    "12.4 MB/s",
    "1.2 / 2.8 GB",
    "43%",
  ]);
  assert.equal(
    buildDownloadPillTooltipDetail(activeKnown),
    "43% · 1.2 GB di 2.8 GB · 12.4 MB/s"
  );
  assert.equal(
    buildDownloadPillTooltipDetail(activeKnown, "of"),
    "43% · 1.2 GB of 2.8 GB · 12.4 MB/s"
  );

  const stalledKnown = {
    ...activeKnown,
    totalSpeedBps: 0,
    allStalled: true,
  };
  assert.deepEqual(buildDownloadPillFrames(stalledKnown), [
    "1.2 / 2.8 GB",
    "43%",
  ]);

  const activeUnknown = {
    totalBytes: 450 * 1024 ** 2,
    expectedTotalBytes: null,
    percent: null,
    totalSpeedBps: 8.5 * 1024 ** 2,
    allStalled: false,
  };
  assert.deepEqual(buildDownloadPillFrames(activeUnknown), [
    "8.5 MB/s",
    "450 MB",
  ]);
  assert.equal(
    buildDownloadPillTooltipDetail(activeUnknown),
    "450 MB · 8.5 MB/s"
  );
});
