# Imported skills

Open-source agent skills, copied unchanged from the pinned commits below unless
a row says otherwise. AGENTS.md wins on any conflict. To update a skill, copy
its folder again from a newer commit and change the pin.

| Skill | Use it for | Source | License |
|---|---|---|---|
| frontend-design | Distinctive, polished UI | anthropics/skills | Apache-2.0 (in its folder) |
| vercel-react-best-practices | React and Next.js speed rules | vercel-labs/agent-skills (`react-best-practices`) | MIT (upstream README) |
| next-bundle-optimizer | Smaller first-load JavaScript | vercel/next.js | MIT |
| web-design-guidelines | UI review: accessibility, forms, focus, copy | vercel-labs/agent-skills + vercel-labs/web-interface-guidelines | MIT. Changed: reads the pinned `guidelines.md` (upstream `command.md`) instead of fetching the live URL |
| core-web-vitals | LCP, INP and CLS with evidence | addyosmani/web-quality-skills | MIT |
| systematic-debugging | Root cause before any fix | obra/superpowers | MIT |
| test-driven-development | Red test first | obra/superpowers | MIT |
| variant-analysis | Find other copies of a bug | trailofbits/skills | CC-BY-SA-4.0 |
| supabase-postgres-best-practices | Queries, indexes, RLS, migrations | supabase/agent-skills | MIT |
| supabase | Auth, Storage, RLS, Cron, Queues | supabase/agent-skills | MIT |
| playwright-cli | Browser checks and QA walks (`npx playwright cli`) | microsoft/playwright-cli | Apache-2.0 |
| playwright-explore-website | Exploratory website testing and test-case generation | github/awesome-copilot | MIT |
| security-review | Cross-file vulnerability, secrets and dependency review | github/awesome-copilot | MIT |
| verification-before-completion | Evidence before saying "done" or "live" | obra/superpowers | MIT |
| differential-review | Security review of risky diffs | trailofbits/skills | CC-BY-SA-4.0 |
| github-actions-hardening | CI workflow security | github/awesome-copilot | MIT |
| agentic-eval | Rubric, judge and refine loops for generated output | github/awesome-copilot | MIT |
| ai-prompt-engineering-safety-review | Review prompts for injection, leakage, bias and robustness | github/awesome-copilot | MIT |
| writing-plans | Split work into small tasks | obra/superpowers | MIT |
| subagent-driven-development | Build a plan with subagents and reviews | obra/superpowers | MIT |
| dispatching-parallel-agents | Run independent tasks in parallel | obra/superpowers | MIT |
| accessibility | WCAG 2.2 audit and fixes (contrast, focus, ARIA, targets) | addyosmani/web-quality-skills | MIT |
| vercel-react-view-transitions | React `<ViewTransition>` page and element animation | vercel-labs/agent-skills (`react-view-transitions`) | MIT (skill frontmatter) |
| vercel-optimize | Metric-first Vercel cost and speed audit (Active CPU, invocations, caching) | vercel-labs/agent-skills (`vercel-optimize`) | MIT (upstream README) |
| github-actions-efficiency | Cut CI minutes without hiding required checks | github/awesome-copilot | MIT |
| vercel-composition-patterns | Compound components, no boolean-prop sprawl, React 19 APIs | vercel-labs/agent-skills (`composition-patterns`) | MIT (skill frontmatter) |
| vercel-deploy-pipeline | Promote, roll back and canary on Vercel (DevOps; our release rules win) | SkillMedev/skills | MIT |
| sev-triage | Severity call before root cause when production breaks | SkillMedev/skills | MIT |
| postmortem-writer | Blameless postmortem with a log timeline and owned actions | SkillMedev/skills | MIT |

AdBrain's own repo-local skill (not imported): `meta-ads-campaign-qa` (#419), the Meta
dry-run gate and plan check before any campaign change.

License texts are in [LICENSES](LICENSES/). vercel-labs/agent-skills states MIT
in its README and ships no license file.

## Pins (Oct 24, 2026)

- anthropics/skills `dbd4588f9e1033efb41dad4bef2f7947c8993d44`
- vercel-labs/agent-skills `063bee94c3f4df8453406c830b0a7df0f2860278` (react-best-practices, web-design-guidelines); `18e8440f8e9eebe072fe1617bf19af957e942a97` (react-view-transitions, composition-patterns, #3616, vercel-optimize, #3619)
- vercel-labs/web-interface-guidelines `434b7f91364665f2f733b310ec54809bf8f37937`
- vercel/next.js (canary) `8b583887cee277dd7036bcfdfeafbd1d6e37fc59`
- addyosmani/web-quality-skills `afa8da942115f2961fdbfa80807ea0b232ff6c00`
- supabase/agent-skills `c9be0e931b7930f7d02126d04774d904c381e7d7`
- microsoft/playwright-cli `b1a5903c5b633b8c9f843ad7b629c2a78437040c`
- obra/superpowers `2ce8aa15d05bd57213e6f746f953aafb7ded7a8b`
- trailofbits/skills `196a9073ab10d35bacf111f945e02c00b2c6883a`
- github/awesome-copilot `d85f762d6e521abf5fe16703946e9b38adc42da7`; `661f6a79af554bc8dde726805b757a35b3a6224a` (github-actions-efficiency, #3619)
- SkillMedev/skills `97a13607d669157a4a16d5ba79b77f208319f7b9` (small repo, content read by the CTO before adoption, #408)

## Our own skills (vanshulgoyal101/skills)

Synced unchanged (frontmatter added) from the commit pinned in
[own-skills.json](own-skills.json) by `node scripts/sync-own-skills.mjs`. Edit them
upstream, not here; to update, change the pin or lists and re-run the script. Kits
(`kits` in the manifest) copy a whole `templates/<kit>/` folder; relative links point at the
synced copy or the pinned file on GitHub. Same
owner, so no licence question. The CTO publishes `Lesson:` lines there.

| Skill | Use it for |
|---|---|
| multi-worker-delivery | Coordinating several agents: one writer, handoffs, idle workers |
| post-deploy-production-guard | Smoke, rollback and promotion after a deploy |
| ci-merge-throughput | Keeping CI and auto-merge fast |
| verification-gates | Gates before claiming done or released |
| task-aware-llm-routing | Which model for which task |
| budget-aware-provider-routing | Paid vs free provider order |
| provider-cooldown-rotation | Rate limits and fallbacks across providers and keys |
| validated-multimodal-generation | Generating and validating ad images and copy |
| external-api-error-contracts | Meta and other API errors, honest user messages |
| rendered-ui-evidence | Screenshots and evidence for UI changes |
| mobile-input-and-motion | Phone input, gestures and motion |
| hydration-determinism | React hydration mismatches |
| supabase-rls-complete | Complete RLS coverage |
| database-invariants | Constraints that match what the product does |
| security-boundary-contracts | Tenant and auth boundaries |
| payment-state-reconciliation | Payment states that match the provider |
| animated-landing-site | Premium animated marketing site: hero film, scroll story, mobile tests (owner's skill; `vanshulgoyal101/skills@37cbc25091d17f986547ad1378f835d4b9abdc8a`) |
| agent-team-orchestration | Durable role ownership, restart recovery and release coordination |
| execution-boundary-diagnostics | Diagnose command failures at the execution boundary before changing code |
| zero-dependency-ci-validators | Repository integrity checks that run before dependency installation |
| ad-creative-production | Make, score and deliver paid-social ads; routes into the playbook kit |
| ad-creative-playbook | Kit (`templates/ad-creative-playbook`, 90 files): ad craft, video/image/audio formats, platform specs, case studies, check scripts, templates |
| code-driven-ad-video | Ad films built in code (Blender `bpy`, seekable HTML); kit with a worked clay film in `example/` |
| spec-ad-mockups | Unofficial concept ads for prospect brands |
| cold-email-outreach | Prospect research, qualification and US/Canada cold-email rules |
| seo | Technical SEO, answer engines, structured data and local discovery | magnus919/agent-skills (`seo`) @ `40d68483ff04e9f34487df1f06927aa717593cda` | MIT |
| copywriting | Clear, evidence-based marketing copy and conversion CTAs | coreyhaines31/marketingskills (`skills/copywriting`) @ `64d38bd2457a813a7c8db1f2f7d0a0cd87bdecb1` | MIT |
