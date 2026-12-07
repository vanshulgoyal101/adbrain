"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { ArrowDown, ArrowRight, Check, CirclePause, MapPin, MessageCircle, ShieldCheck } from "lucide-react";
import { MARKETING_FAQS } from "@/lib/seo/jsonLd";
import { PRICING_FAQS, PRICING_POINTS } from "@/lib/pricing-words";
import { IDEAS } from "@/lib/ideas";
import { PublicFooter, PublicHeader } from "@/components/public-chrome";
import { siteTranslator, type SiteWords } from "@/i18n/site-words";
import styles from "./marketing-home.module.css";

// Digits only, for wa.me; unset renders no support link (#289: the owner supplies the number).
const SUPPORT_WHATSAPP = (process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP ?? "").replace(/\D/g, "");

// Below the first screen: kept out of the initial bundle, with its box reserved so nothing shifts.
const AdbrainCycle = dynamic(() => import("@/components/adbrain-cycle").then((m) => m.AdbrainCycle), {
  ssr: false,
  loading: () => <div className={styles.cyclePlaceholder} aria-hidden="true" />,
});


export function MarketingHome({ words }: { words?: SiteWords }) {
  const t = siteTranslator(words);

  return (
    <div className={styles.page}>
      <a href="#main-content" className={styles.skip}>{t("home.skip")}</a>
      <PublicHeader words={words} nav={<><Link href="/ideas" className={styles.exampleLink}>{t("home.ideas")}</Link><a href="#cycle" className={styles.exampleLink}>{t("home.howItWorks")}</a></>} />
      <main id="main-content">
        <section className={styles.hero} aria-labelledby="hero-title">
          <div className={styles.heroMedia}>
          <picture>
            <source media="(max-width: 760px)" srcSet="/hero-ads-mobile.webp" />
            <Image src="/hero-ads.webp" alt={t("home.heroAlt")} fill sizes="100vw" loading="eager" fetchPriority="high" className={styles.heroPhoto} />
          </picture>
          </div>
          <div className={styles.heroContent}>
            <h1 id="hero-title" className={styles.heroStatement}>{t("home.heroTitle")}</h1>
            <p className={styles.hinglish} lang={t("home.hinglishLang")}>{t("home.hinglish")}</p>
            <p className={styles.heroDescription}>{t("home.heroDescription")}</p>
            <div className={styles.actions}>
              <Link href="/login?intro=1" className={styles.primary}>{t("home.firstAdFree")} <ArrowRight aria-hidden="true" size={18} /></Link>
              <a href="#cycle" className={styles.heroSecondary}>{t("home.seeHow")} <ArrowDown aria-hidden="true" size={17} /></a>
            </div>
            <p className={styles.heroNote}>{t("home.heroNote")}</p>
          </div>
          <p className={styles.heroCaption}>{t("home.heroCaption")}</p>
        </section>

        <section id="cycle" className={styles.cycle} aria-labelledby="cycle-title">
          <h2 id="cycle-title">{t("home.cycleTitle")}</h2>
          <p>{t("home.cycleIntro")}</p>
          <AdbrainCycle words={words} showSteps className={styles.cycleWidget} />
        </section>

        <section id="example" className={styles.example} aria-labelledby="example-title">
          <div className={styles.sectionHeading}>
            <div><h2 id="example-title">{t("home.exampleTitle")}</h2></div>
            <Link href="/ideas" className={styles.textLink}>{t("home.seeAllIdeas")} <ArrowRight size={18} aria-hidden="true" /></Link>
          </div>
          <ul className={styles.ideaGrid}>
            {IDEAS.slice(0, 4).map((idea) => (
              <li key={idea.slug}>
                <Link href={`/ideas/${idea.slug}`}>
                  <Image src={idea.ads[0].image} alt={t("home.ideaAlt", { title: idea.title.toLowerCase(), headline: idea.ads[0].headline })} width={720} height={900} sizes="(max-width: 760px) 50vw, 300px" />
                  <span>{idea.industry}</span>
                </Link>
              </li>
            ))}
          </ul>
          <p className={styles.exampleFoot}>{t("home.exampleFoot")}</p>
        </section>

        <section className={styles.safety} aria-labelledby="safety-title">
          <div>
            <ShieldCheck size={30} aria-hidden="true" />
            <h2 id="safety-title">{t("home.safetyTitle")}</h2>
            <p>{t("home.safetyIntro")}</p>
            {SUPPORT_WHATSAPP && <a className={styles.support} href={`https://wa.me/${SUPPORT_WHATSAPP}`} target="_blank" rel="noopener noreferrer"><MessageCircle size={18} aria-hidden="true" /> {t("home.support")}</a>}
          </div>
          <ul>
            <li><Check aria-hidden="true" /><div><h3>{t("home.approveTitle")}</h3><p>{t("home.approveBody")}</p></div></li>
            <li><CirclePause aria-hidden="true" /><div><h3>{t("home.limitTitle")}</h3><p>{t("home.limitBody")}</p></div></li>
            <li><MapPin aria-hidden="true" /><div><h3>{t("home.pageTitle")}</h3><p>{t("home.pageBody")}</p></div></li>
          </ul>
        </section>

        <section id="pricing" className={`${styles.faq} ${styles.pricing}`} aria-labelledby="pricing-title">
          <div>
            <h2 id="pricing-title">{t("home.pricing")}</h2>
            <ul>{PRICING_POINTS.map((point) => <li key={point.lead}><strong>{point.lead}</strong> {point.text}</li>)}</ul>
          </div>
          <div>{PRICING_FAQS.map((faq) => <details key={faq.question}><summary>{faq.question}</summary><p>{faq.answer}</p></details>)}</div>
        </section>

        <section className={styles.faq} aria-labelledby="faq-title">
          <div><h2 id="faq-title">{t("home.faq")}</h2><Link href="/login?intro=1" className={styles.primary}>{t("home.getStarted")} <ArrowRight size={18} aria-hidden="true" /></Link></div>
          <div>{MARKETING_FAQS.map((faq) => <details key={faq.question}><summary>{faq.question}</summary><p>{faq.answer}</p></details>)}</div>
        </section>
      </main>
      <PublicFooter words={words} />
    </div>
  );
}