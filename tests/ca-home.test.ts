import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// #3605: the Canada landing page (public/ca) is served at /.
describe("Canada home page", () => {
  it("rewrites / to the static page", async () => {
    const config = (await import("../next.config")).default;
    const rules = await config.rewrites!();
    const before = Array.isArray(rules) ? [] : rules.beforeFiles;
    expect(before).toContainEqual({ source: "/", destination: "/ca/index.html" });
  });

  it("uses absolute asset URLs, since / is not the folder the page lives in", () => {
    const html = readFileSync(join(process.cwd(), "public/ca/index.html"), "utf8");
    expect(html).toContain("/ca/assets/");
    expect(html.match(/[^/]assets\/(img|fonts|ads|film)\//g)).toBeNull();
  });

  it("defers hero film loading until the hero is visible", () => {
    const html = readFileSync(join(process.cwd(), "public/ca/index.html"), "utf8");
    expect(html).toContain('data-src="/ca/assets/film/adbrain-film.mp4"');
    expect(html).not.toContain('id="hero-vid" muted playsinline loop preload=');
  });

  it("starts the film only once the phone video itself is in view", () => {
    const app = readFileSync(join(process.cwd(), "sites/ca/build/app.js"), "utf8");
    expect(app).toContain("let heroOn = !watch");
    expect(app).toMatch(/\.observe\(vid\);/);
    expect(app).not.toMatch(/\.observe\(hero\)/);
  });

  it("uses page-owned player buttons so Escape never lands in native video controls", () => {
    const html = readFileSync(join(process.cwd(), "public/ca/index.html"), "utf8");
    const video = html.match(/<video id="v-video"[^>]*>/)?.[0] ?? "";
    expect(video).not.toMatch(/\bcontrols\b/);
    expect(html).toContain('id="v-play"');
    expect(html).toContain('id="v-snd"');
  });

  it("captures Escape at the window boundary while the ad viewer is open", () => {
    const app = readFileSync(join(process.cwd(), "sites/ca/build/app.js"), "utf8");
    expect(app).toContain("viewer.classList.contains('open')");
    expect(app).toMatch(/e\.stopPropagation\(\);\s*closeAd\(\);\s*\}\s*\}, true\);/);
  });
});
