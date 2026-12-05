// #3352: the pass/fail rules of scripts/restore-walk.mts, kept free of the browser so tests can prove they bite.

/** Every signed-in screen the restore-day walk visits, with the blocked core items whose work shows on it. */
export const SCREENS = [
  { key: "home", path: "/dashboard", issues: [3068, 3318, 3327, 3334, 3341] },
  { key: "brand", path: "/brand", issues: [] },
  { key: "create", path: "/create", issues: [] },
  { key: "review", path: "/studio", issues: [] },
  { key: "campaigns", path: "/campaigns", issues: [3310, 3317, 3326, 3335] },
  { key: "campaign-detail", path: null, issues: [3317, 3326, 3335] },
  { key: "enquiries", path: "/leads", issues: [3324, 3332, 3333] },
  { key: "settings", path: "/settings", issues: [3349] },
];
export const VIEWPORTS = [{ name: "390", width: 390, height: 844 }, { name: "1440", width: 1440, height: 900 }];
export const LOCALES = ["en", "hi"];

/** Only what a person would be stopped by: axe's serious and critical findings. */
export function blockingViolations(violations) {
  return (violations ?? []).filter((violation) => violation.impact === "serious" || violation.impact === "critical");
}

/** The failures of one screen at one size and language; an empty list is a pass. */
export function screenFindings({ status, text, errorTitles, consoleErrors, violations, overflowPx }) {
  const findings = [];
  if (!(status >= 200 && status < 400)) findings.push(`HTTP ${status}`);
  if ((errorTitles ?? []).some((title) => title && String(text ?? "").includes(title))) findings.push("error screen");
  if ((consoleErrors ?? []).length) findings.push(`${consoleErrors.length} console error(s): ${String(consoleErrors[0]).slice(0, 120)}`);
  const blocking = blockingViolations(violations);
  if (blocking.length) findings.push(`axe: ${blocking.map((violation) => violation.id).join(", ")}`);
  if (overflowPx > 0) findings.push(`${overflowPx}px horizontal overflow`);
  return findings;
}

/** One table, one row per screen, naming the issues that screen covers and every size/language that failed. */
export function summaryTable(results) {
  const lines = ["| Screen | Issues | Result | Failures |", "| --- | --- | --- | --- |"];
  for (const screen of SCREENS) {
    const rows = results.filter((result) => result.screen === screen.key);
    if (!rows.length) { lines.push(`| ${screen.key} | ${issueList(screen.issues)} | NOT RUN | |`); continue; }
    const failed = rows.filter((row) => row.findings.length);
    lines.push(`| ${screen.key} | ${issueList(screen.issues)} | ${failed.length ? "FAIL" : "PASS"} (${rows.length - failed.length}/${rows.length}) | ${failed.map((row) => `${row.viewport} ${row.locale}: ${row.findings.join("; ")}`).join("<br>")} |`);
  }
  return lines.join("\n");
}

const issueList = (issues) => (issues.length ? issues.map((number) => `#${number}`).join(" ") : "core loop");

/** A walk that skipped, missed a screen or attempted a Meta write is never a pass. */
export function restoreWalkOutcome({ skipped, results, metaWrites }) {
  if (skipped) return { status: "SKIPPED", exitCode: 1, message: "Restore walk SKIPPED: Coverage NOT run." };
  const expected = SCREENS.length * VIEWPORTS.length * LOCALES.length;
  const failures = results.filter((result) => result.findings.length).length + (metaWrites?.length ? 1 : 0) + Math.max(0, expected - results.length);
  if (failures > 0) return { status: "FAILED", exitCode: 1, message: `Restore walk FAILED: ${failures} problem(s)` };
  return { status: "PASSED", exitCode: 0, message: "Restore walk PASSED" };
}
