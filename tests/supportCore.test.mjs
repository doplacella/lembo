import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  SUPPORT_EMAIL,
  GITHUB_ISSUES_NEW_URL,
  sanitizeSingleLine,
  buildSupportSubject,
  buildSupportMessageBody,
  buildSupportMailtoUrl,
  buildGithubIssueUrl,
  formatSupportDiagnostics,
  formatStoreRatingLabel,
  formatStoreReviewDate,
} = require("../.tmp-tests/src/utils/supportCore.js");

test("sanitizeSingleLine strips control chars and CRLF sequences", () => {
  assert.equal(sanitizeSingleLine("  Oggetto\r\nBcc:evil@x.com\t!  "), "Oggetto Bcc:evil@x.com !");
  assert.equal(sanitizeSingleLine("a".repeat(200), 20).length, 20);
});

test("buildSupportSubject prepends tab-specific Lembo tag", () => {
  assert.equal(buildSupportSubject("feedback", ""), "[Lembo Feedback]");
  assert.equal(buildSupportSubject("feature", "Color picker"), "[Lembo Richiesta] Color picker");
  assert.equal(buildSupportSubject("bug", "Crash audio"), "[Lembo Bug] Crash audio");
});

test("buildSupportMailtoUrl encodes safely and respects length cap", () => {
  const url = buildSupportMailtoUrl("feedback", "Ciao", "Ottima app!", null);
  assert.ok(url.startsWith(`mailto:${SUPPORT_EMAIL}?subject=`));
  assert.ok(!url.includes("\r") && !url.includes("\n"));

  const longUrl = buildSupportMailtoUrl("bug", "Lungo", "x".repeat(3000), "diag");
  assert.ok(longUrl.length <= 1850);
  assert.ok(!/%[0-9A-Fa-f]?$/.test(longUrl));
});

test("buildGithubIssueUrl sets expected label for bug and feature", () => {
  const feat = buildGithubIssueUrl("feature", "Idea", "Aggiungere tema", null);
  assert.ok(feat.startsWith(`${GITHUB_ISSUES_NEW_URL}?labels=enhancement&title=`));

  const bug = buildGithubIssueUrl("bug", "Errore", "Dettaglio bug", "--- Info ---\nVersione: 0.77.3");
  assert.ok(bug.startsWith(`${GITHUB_ISSUES_NEW_URL}?labels=bug&title=`));
  assert.ok(bug.includes(encodeURIComponent("Versione: 0.77.3")));
});

test("formatSupportDiagnostics formats fields without empty noise", () => {
  const block = formatSupportDiagnostics(
    { appVersion: "0.77.3", osLabel: "Windows 11 (Build 26100.1)", arch: "x86_64", monitorCount: 2 },
    { effectiveTheme: "dark", surfaceTheme: "liquid-glass", accentColor: "sky", dpr: 1.25, viewport: "960x560" }
  );
  assert.ok(block.includes("Versione: 0.77.3"));
  assert.ok(block.includes("Monitor rilevati: 2"));
  assert.ok(block.includes("Scala DPI: 125%"));
  assert.ok(block.includes("Canvas: 960x560"));
});

test("buildSupportMessageBody includes diagnostics only when provided", () => {
  const plain = buildSupportMessageBody("bug", "Problema X");
  assert.ok(plain.includes("Segnalazione anomalia Lembo:"));
  assert.ok(!plain.includes("Info sistema"));

  const withDiag = buildSupportMessageBody("bug", "Problema X", "--- Info sistema (opzionali) ---");
  assert.ok(withDiag.includes("Info sistema"));
});

test("formatStoreRatingLabel and formatStoreReviewDate format Italian strings cleanly", () => {
  assert.equal(formatStoreRatingLabel(null), "—");
  assert.equal(formatStoreRatingLabel(0), "—");
  assert.equal(formatStoreRatingLabel(4.75), "4,8");
  assert.equal(formatStoreRatingLabel(6), "5,0");
  assert.equal(formatStoreReviewDate("2026-12-18T10:20:00Z"), "18 dic 2026");
  assert.equal(formatStoreReviewDate("2026-01-05"), "5 gen 2026");
  assert.equal(formatStoreReviewDate(null), "");
});
