"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Check, CirclePause, MapPin } from "lucide-react";
import { IDEAS } from "@/lib/ideas";
import { PublicFooter, PublicHeader } from "@/components/public-chrome";
import { siteTranslator, type SiteWords } from "@/i18n/site-words";
import styles from "./new-home.module.css";

// Below the first screen: kept out of the initial bundle, with its box reserved so nothing shifts.
const AdbrainCycle = dynamic(() => import("@/components/adbrain-cycle").then((m) => m.AdbrainCycle), {
  ssr: false,
  loading: () => <div className={styles.cyclePlaceholder} aria-hidden="true" />,
});

// #3602: same words (#3513 owns the copy), same sign-up link as `/`; only the design differs.
export function NewHome({ words }: { words?: SiteWords }) {
  const t = siteTranslator(words);
  const ads = IDEAS.slice(0, 3);

  return (
    <div className={styles.page}>
      <PublicHeader words={words} nav={<Link href="/ideas" className={styles.navLink}>{t("home.ideas")}</Link>} />
      <main id="main-content">
        <section className={styles.hero} aria-labelledby="new-title">
          <div className={styles.copy}>
            <h1 id="new-title">{t("home.heroTitle")}</h1>
            <p className={styles.lede}>{t("home.heroDescription")}</p>
            <div className={styles.actions}>
              <Link href="/login?intro=1" className={styles.start}>{t("home.firstAdFree")} <ArrowRight aria-hidden="true" size={18} /></Link>
              <a href="#cycle" className={styles.how}>{t("home.seeHow")}</a>
            </div>
            <p className={styles.note}>{t("home.heroNote")}</p>
          </div>
          <ol className={styles.stack} aria-label={t("home.exampleTitle")}>
            {ads.map((idea, i) => (
              <li key={idea.slug} className={styles.card} data-n={i}>
                <Image src={idea.ads[0].image} alt={t("home.ideaAlt", { title: idea.title.toLowerCase(), headline: idea.ads[0].headline })} width={720} height={900} sizes="(max-width: 760px) 60vw, 300px" priority={i === 0} />
              </li>
            ))}
          </ol>
        </section>

        <section id="cycle" className={styles.cycle} aria-labelledby="new-cycle">
          <h2 id="new-cycle">{t("home.cycleTitle")}</h2>
          <p>{t("home.cycleIntro")}</p>
          <AdbrainCycle words={words} showSteps className={styles.cycleWidget} />
        </section>

        <section className={styles.trust} aria-labelledby="new-trust">
          <h2 id="new-trust">{t("home.safetyTitle")}</h2>
          <ul>
            <li><Check aria-hidden="true" /><div><h3>{t("home.approveTitle")}</h3><p>{t("home.approveBody")}</p></div></li>
            <li><CirclePause aria-hidden="true" /><div><h3>{t("home.limitTitle")}</h3><p>{t("home.limitBody")}</p></div></li>
            <li><MapPin aria-hidden="true" /><div><h3>{t("home.pageTitle")}</h3><p>{t("home.pageBody")}</p></div></li>
          </ul>
          <Link href="/login?intro=1" className={styles.start}>{t("home.getStarted")} <ArrowRight aria-hidden="true" size={18} /></Link>
        </section>
      </main>
      <PublicFooter words={words} />
    </div>
  );
}
