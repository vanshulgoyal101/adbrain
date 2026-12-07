import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * #3508: the owner's market (currency, timezone, locale) comes from `src/domain/market.ts`, not from new literals.
 * Counts India-only literals per file; the baseline only shrinks. A new file or a higher count fails; lower the
 * number when you remove one.
 */
const ROOT = join(__dirname, "..");
const PATTERN = /"INR"|Asia\/Kolkata|en-IN|₹/g;
const ALLOWED = /^src\/(domain\/market\.ts|lib\/payments|lib\/meta\/managed|app\/api\/(payments|internal))/;

const BASELINE: Record<string, number> = {
  "src/app/(app)/dashboard/page.tsx": 1,
  "src/app/api/creatives/generate/route.ts": 2,
  "src/app/api/cron/core-scoreboard/route.ts": 1,
  "src/app/api/cron/enforce-spend/route.ts": 1,
  "src/app/api/feedback/pilot-day7/route.ts": 1,
  "src/app/api/meta/connections/status/route.ts": 2,
  "src/app/api/spend-limits/route.ts": 1,
  "src/app/api/whatsapp/webhook/route.ts": 1,
  "src/app/for/[segment]/page.tsx": 3,
  "src/components/ad-results.tsx": 2,
  "src/components/billing-tabs.tsx": 2,
  "src/components/campaign-chat.tsx": 1,
  "src/components/campaign-marked-figures.tsx": 2,
  "src/components/campaigns.tsx": 1,
  "src/components/campaigns/budget-field.tsx": 2,
  "src/components/campaigns/use-prepare-flow.ts": 1,
  "src/components/pilot-day7-card.tsx": 1,
  "src/components/production-checkout.tsx": 8,
  "src/components/setup-go-live.tsx": 5,
  "src/components/test-checkout.tsx": 5,
  "src/components/workspace-home.tsx": 1,
  "src/i18n/duration.ts": 1,
  "src/lib/alerts/daily-results.ts": 3,
  "src/lib/alerts/reply-text.ts": 4,
  "src/lib/alerts/sender.ts": 3,
  "src/lib/audit-labels.ts": 3,
  "src/lib/brand/meter.ts": 1,
  "src/lib/campaign/budget-edit-form.ts": 1,
  "src/lib/campaign/budget-edit.ts": 1,
  "src/lib/campaign/budget.ts": 3,
  "src/lib/campaign/expectations.ts": 7,
  "src/lib/campaign/funding-check.ts": 1,
  "src/lib/campaign/home-results.ts": 2,
  "src/lib/campaign/meta-wait.ts": 2,
  "src/lib/campaign/performance.ts": 3,
  "src/lib/campaign/plan-check.ts": 2,
  "src/lib/campaign/planner.ts": 3,
  "src/lib/campaign/preflight.ts": 4,
  "src/lib/campaign/real-enquiry-cost.ts": 2,
  "src/lib/campaign/result-evidence.ts": 3,
  "src/lib/campaign/review-blocker-words.ts": 2,
  "src/lib/campaign/spend-cap-minimum.ts": 2,
  "src/lib/campaign/spend.ts": 1,
  "src/lib/campaign/verdict.ts": 7,
  "src/lib/campaign/whatsapp-handoff.ts": 2,
  "src/lib/campaign/whatsapp-questions.ts": 4,
  "src/lib/creative/ad-composite.tsx": 2,
  "src/lib/creative/claim-support.ts": 1,
  "src/lib/creative/concept-validate.ts": 1,
  "src/lib/creative/concept.ts": 1,
  "src/lib/creative/currency.ts": 6,
  "src/lib/creative/interview-validation.ts": 1,
  "src/lib/creative/policy-rules.ts": 1,
  "src/lib/creative/summary.ts": 3,
  "src/lib/feedback/pilot-day7.ts": 1,
  "src/lib/format.ts": 17,
  "src/lib/ideas/businesses.ts": 3,
  "src/lib/leads/answers.ts": 1,
  "src/lib/leads/csv.ts": 1,
  "src/lib/llm/key-health.ts": 1,
  "src/lib/meta-shared/ad-account-money.ts": 6,
  "src/lib/meta-shared/setup-checklist.ts": 3,
  "src/lib/meta-shared/token-expiry.ts": 1,
  "src/lib/meta/client/account-cap.ts": 1,
  "src/lib/meta/client/ad-sets.ts": 1,
  "src/lib/meta/client/error-messages.ts": 3,
  "src/lib/meta/client/reads.ts": 1,
  "src/lib/meta/connection-access.ts": 1,
  "src/lib/meta/connection-repository.ts": 1,
  "src/lib/meta/insights.ts": 3,
  "src/lib/observability/core-scoreboard-northstar.ts": 2,
  "src/lib/observability/core-scoreboard.ts": 2,
  "src/lib/observability/scoreboard-pilots.ts": 2,
  "src/lib/plan/status.ts": 1,
  "src/lib/pricing-words.ts": 6,
  "src/lib/seasonal.ts": 2,
  "src/lib/segments.ts": 5,
  "src/lib/work-queue.ts": 4
};

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : /\.tsx?$/.test(name) ? [path] : [];
  });
}

describe("India-only literals do not grow (#3508)", () => {
  it("stays at or under the baseline in every file", () => {
    const over: string[] = [];
    for (const file of files(join(ROOT, "src"))) {
      const path = relative(ROOT, file).split("\\").join("/");
      if (ALLOWED.test(path)) continue;
      const count = (readFileSync(file, "utf8").match(PATTERN) ?? []).length;
      if (count > (BASELINE[path] ?? 0)) over.push(`${path}: ${count} > ${BASELINE[path] ?? 0}`);
    }
    expect(over).toEqual([]);
  });
});
