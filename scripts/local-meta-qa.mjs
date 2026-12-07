import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { createHmac } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";
import pg from "pg";
import { createClient } from "@supabase/supabase-js";
import { buildSchema } from "./build-schema.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
// #3436: CI has a normal Docker daemon; on the Mac the dedicated Colima profile is used.
const dockerEnv = { ...process.env, DOCKER_HOST: process.env.CI ? process.env.DOCKER_HOST : `unix://${process.env.HOME}/.colima/adbrain-qa/docker.sock` };
const local = JSON.parse(execFileSync("supabase", ["status", "--workdir", root, "-o", "json"], { env: dockerEnv, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }));
for (const key of ["API_URL", "DB_URL"]) assert.ok(["127.0.0.1", "localhost"].includes(new URL(local[key]).hostname), "Only loopback Supabase is permitted.");
const derive = label => createHmac("sha256", local.SERVICE_ROLE_KEY).update(`adbrain-local-qa:${label}`).digest("base64");
const envFile = new URL("../.env.local", import.meta.url);
const inherited = existsSync(envFile) ? parseEnv(readFileSync(envFile, "utf8")) : {};
const env = { ...process.env, ...Object.fromEntries(Object.keys(inherited).map(key => [key, ""])) };
Object.assign(env, {
  NEXT_PUBLIC_SUPABASE_URL: local.API_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY: local.ANON_KEY,
  SUPABASE_SERVICE_ROLE_KEY: local.SERVICE_ROLE_KEY, NEXT_PUBLIC_SITE_URL: "http://localhost:3939",
  NEXT_PUBLIC_DEV_AUTH_BYPASS: "", DEV_LOGIN_EMAIL: "meta-qa@example.test", DEV_LOGIN_PASSWORD: derive("password"),
  DEMO_USER_EMAIL: "demo@example.test", TRAFFIC_GENERATOR_MAX_ROUNDS: "1",
  CREATIVE_MAX_TOKENS: "6000", CREATIVE_REASONING_EFFORT: "medium",
  META_TOKEN_ENCRYPTION_KEY: derive("encryption"),
  META_APP_ID: "local-qa-not-a-meta-app", META_APP_SECRET: "local-qa-not-a-meta-secret", META_LOGIN_CONFIG_ID: "", META_SYSTEM_USER_TOKEN: "", META_AD_ACCOUNT_ID: "", META_PAGE_ID: "",
  META_CONNECT_ROLLOUT: "enabled", META_CONNECT_PILOT_USER_ID: "",
  GOOGLE_AI_API_KEYS: "", GROQ_API_KEYS: "", OPENROUTER_API_KEYS: "", CEREBRAS_API_KEYS: "", FALAI_API_KEY: "", OPENAI_API_KEY: "",
  CRON_SECRET: "", IMAGE_PROVIDER: "none", IMAGE_PROVIDER_FALLBACK: "none",
  PAYMENTS_TEST_ENABLED: "false", RAZORPAY_KEY_ID: "", RAZORPAY_KEY_SECRET: "",
  RAZORPAY_TEST_KEY_ID: "", RAZORPAY_TEST_KEY_SECRET: "", RAZORPAY_TEST_ACCOUNT_ID: "", RAZORPAY_TEST_WEBHOOK_SECRET: "",
  WORKSPACE_CHECK_URL: "http://localhost:3939", META_CONNECT_UI_BASE_URL: "http://localhost:3939",
});
const mode = process.argv[2];
if (mode === "payments-dev") {
  // The old root `.env` was merged into `.env.local` (CEO, Oct 29), which may also hold live keys: prefer the test pair,
  // take the standard pair only when it is itself a test key. The rzp_test_ check below still refuses anything live.
  const payments = inherited;
  const useTestPair = Boolean(payments.RAZORPAY_TEST_KEY_ID || payments.RAZORPAY_TEST_KEY_SECRET)
    || !(payments.RAZORPAY_KEY_ID ?? "").startsWith("rzp_test_");
  const keyId = useTestPair ? payments.RAZORPAY_TEST_KEY_ID : payments.RAZORPAY_KEY_ID;
  const keySecret = useTestPair ? payments.RAZORPAY_TEST_KEY_SECRET : payments.RAZORPAY_KEY_SECRET;
  assert.ok(/^rzp_test_[A-Za-z0-9]+$/.test(keyId ?? "") && keySecret?.trim(), "Razorpay test credentials required.");
  assert.ok(/^acc_[A-Za-z0-9]+$/.test(payments.RAZORPAY_TEST_ACCOUNT_ID ?? ""), "Verified Razorpay merchant account ID required.");
  Object.assign(env, {
    PAYMENTS_TEST_ENABLED: "true", RAZORPAY_KEY_ID: keyId, RAZORPAY_KEY_SECRET: keySecret,
    NEXT_PUBLIC_DEV_AUTH_BYPASS: "true",
    RAZORPAY_TEST_ACCOUNT_ID: payments.RAZORPAY_TEST_ACCOUNT_ID,
    RAZORPAY_TEST_WEBHOOK_SECRET: payments.RAZORPAY_TEST_WEBHOOK_SECRET || derive("razorpay-test-webhook"),
    PRODUCT_LOGGING_ENABLED: "false", PRODUCT_LOGGING_DATABASE_ENABLED: "false", NEXT_PUBLIC_PRODUCT_LOGGING_ENABLED: "false",
  });
}
if (mode === "oauth-dev") {
  assert.ok(inherited.META_APP_ID && inherited.META_APP_SECRET, "Existing Meta app credentials required.");
  env.META_APP_ID = inherited.META_APP_ID;
  env.META_APP_SECRET = inherited.META_APP_SECRET;
  env.META_LOGIN_CONFIG_ID = inherited.META_LOGIN_CONFIG_ID ?? "";
}
if (mode === "setup") {
  const database = new pg.Client({ connectionString: local.DB_URL });
  await database.connect();
  try {
    await database.query(buildSchema());
    const admin = createClient(local.API_URL, local.SERVICE_ROLE_KEY, { auth: { persistSession: false } });
    const { data: users, error: listError } = await admin.auth.admin.listUsers();
    if (listError) throw new Error("Local Auth user lookup failed.");
    let user = users.users.find(candidate => candidate.email === env.DEV_LOGIN_EMAIL);
    if (!user) {
      const created = await admin.auth.admin.createUser({ email: env.DEV_LOGIN_EMAIL, password: env.DEV_LOGIN_PASSWORD, email_confirm: true });
      if (created.error || !created.data.user) throw new Error("Local Auth fixture creation failed.");
      user = created.data.user;
    }
    const businessId = "11111111-1111-4111-8111-111111111111";
    await database.query("insert into public.businesses (id,owner_id,name,vertical,description,locations,offers,phone) values ($1,$2,'QA Solar','solar','Local synthetic review fixture',ARRAY['Bengaluru'],ARRAY['Rooftop solar installation'],'+919876543210') on conflict (id) do nothing", [businessId, user.id]);
    for (const [index, headline] of ["Review your rooftop", "Plan your solar installation"].entries()) {
      await database.query("insert into public.creatives (id,business_id,brief,angle,image_url,headline,primary_text,cta,status) values ($1,$2,'Rooftop assessment','Value','/solar-example.jpg',$3,'Book a local rooftop assessment.','Book Now','draft') on conflict (id) do nothing", [`55555555-5555-4555-8555-55555555555${index}`, businessId, headline]);
    }
    // The synthetic business is operator-funded, so its active campaigns need no customer reservation (the activation guard).
    await database.query("insert into private.operator_funded_businesses (business_id, approved_by, reason) values ($1,$2,'Local synthetic fixture') on conflict do nothing", [businessId, user.id]);
    // #3496: launched campaigns in each stored state the screens branch on. Fake Meta ids; nothing here reaches Meta.
    const launched = [
      ["active-results", "active", "100000000000001", { impressions: 18400, clicks: 412, leads: 23, spend: 3150, cpl: 136.96 }, 4],
      ["paused-results", "paused", "100000000000002", { impressions: 9200, clicks: 198, leads: 9, spend: 1480, cpl: 164.44 }, 2],
      ["learning-no-results", "active", "100000000000003", null, 0],
      ["meta-error", "active", null, null, 0],
    ];
    for (const [index, [, status, metaId, results, enquiries]] of launched.entries()) {
      const campaignId = `66666666-6666-4666-8666-66666666666${index}`;
      await database.query("insert into public.campaigns (id,business_id,objective,daily_budget,status,meta_campaign_id,creative_ids,launched_at) values ($1,$2,'leads',500,$3,$4,$5,now() - interval '6 days') on conflict (id) do nothing", [campaignId, businessId, status, metaId, ["55555555-5555-4555-8555-555555555550"]]);
      if (metaId) await database.query("insert into public.campaign_ads (business_id,campaign_id,meta_ad_id,creative_id,variant_index,position) values ($1,$2,$3,'55555555-5555-4555-8555-555555555550',0,0) on conflict (campaign_id, meta_ad_id) do nothing", [businessId, campaignId, `20000000000000${index}`]);
      if (results) {
        await database.query("insert into public.campaign_results (campaign_id,impressions,clicks,leads,spend,cpl) select $1,$2,$3,$4,$5,$6 where not exists (select 1 from public.campaign_results where campaign_id = $1)", [campaignId, results.impressions, results.clicks, results.leads, results.spend, results.cpl]);
        await database.query("insert into public.ad_results (business_id,campaign_id,meta_ad_id,ad_name,effective_status,delivered,impressions,link_clicks,leads,spend_paise) values ($1,$2,$3,'Review your rooftop','ACTIVE',true,$4,$5,$6,$7) on conflict do nothing", [businessId, campaignId, `20000000000000${index}`, results.impressions, results.clicks, results.leads, results.spend * 100]);
      }
      for (let lead = 0; lead < enquiries; lead += 1) {
        await database.query("insert into public.leads (business_id,campaign_id,meta_lead_id,full_name,phone,city,created_time) values ($1,$2,$3,$4,$5,'Bengaluru',now() - ($6 || ' hours')::interval) on conflict do nothing", [businessId, campaignId, `3000000000${index}${lead}`, `QA Enquirer ${index}${lead}`, `+9198765432${index}${lead}`, String(lead * 7 + 1)]);
      }
    }
    await database.query("notify pgrst, 'reload schema'");
    console.log("Local schema and synthetic Auth/business/creative/campaign fixtures ready. No remote services modified.");
  } finally { await database.end(); }
} else {
  const commands = {
    dev: ["npm", ["run", "dev", "--", "--port", "3939"]],
    "payments-dev": ["npm", ["run", "dev", "--", "--hostname", "127.0.0.1", "--port", "3939"]],
    "oauth-dev": ["npm", ["run", "dev", "--", "--port", "3939"]],
    "oauth-check": ["node", ["scripts/check-meta-oauth-entry.mjs"]],
    build: ["npm", ["run", "build"]],
    workspace: ["node", ["scripts/check-workspace-ux.mjs"]],
    connect: ["node", ["scripts/check-meta-connect-ui.mjs"]],
    e2e: ["npx", ["playwright", "test", "e2e/workspace.spec.ts", "--workers=1"]],
    recovery: ["npx", ["playwright", "test", "e2e/campaign-recovery.spec.ts", "--workers=1"]],
    "draft-connect": ["npx", ["playwright", "test", "e2e/draft-connect.spec.ts", "--workers=1"]],
    "connection-recovery": ["npx", ["playwright", "test", "e2e/meta-recovery.spec.ts", "e2e/draft-connect.spec.ts", "e2e/campaign-recovery.spec.ts", "e2e/draft-lifecycle.spec.ts", "--workers=1"]],
    "draft-lifecycle": ["npx", ["playwright", "test", "e2e/draft-lifecycle.spec.ts", "--workers=1"]],
  };
  assert.ok(commands[mode], "Choose setup, dev, payments-dev, oauth-dev, oauth-check, build, workspace, connect, e2e, recovery, draft-connect, or connection-recovery.");
  const [command, args] = commands[mode];
  const child = spawn(command, args, { cwd: root, env, stdio: mode === "oauth-dev" ? ["inherit", "pipe", "pipe"] : "inherit" });
  if (mode === "oauth-dev") {
    const redact = chunk => {
      let text = chunk.toString().replace(/([?&](?:code|state|access_token|appsecret_proof)=)[^&\s]+/g, "$1[redacted]");
      for (const value of [env.META_APP_SECRET, env.SUPABASE_SERVICE_ROLE_KEY, env.META_TOKEN_ENCRYPTION_KEY, env.DEV_LOGIN_PASSWORD]) {
        if (value) text = text.replaceAll(value, "[redacted]");
      }
      return text;
    };
    child.stdout.on("data", chunk => process.stdout.write(redact(chunk)));
    child.stderr.on("data", chunk => process.stderr.write(redact(chunk)));
  }
  for (const signal of ["SIGTERM", "SIGINT"]) process.on(signal, () => child.kill(signal));
  child.on("exit", code => { process.exitCode = code ?? 1; });
}