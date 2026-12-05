"use client";

import { useState } from "react";
import Image from "next/image";
import { Check, Pause, Play, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";
import styles from "./adbrain-cycle.module.css";
import { useNotices } from "@/i18n/notices";
import { siteTranslator, type SiteWords } from "@/i18n/site-words";

const STOPS = [
  { id: "brand" },
  { id: "ads" },
  { id: "approve" },
  { id: "live" },
  { id: "chats" },
  { id: "results" },
] as const;

type StopId = (typeof STOPS)[number]["id"];

type Translate = ReturnType<typeof siteTranslator>;

function Screen({ id, t }: { id: StopId; t: Translate }) {
  switch (id) {
    case "brand":
      return (
        <div className={styles.brandCard}>
          <p className={styles.cardTitle}>{t("cycle.businessName")}</p>
          <dl>
            <div><dt>{t("cycle.business")}</dt><dd>{t("cycle.businessValue")}</dd></div>
            <div><dt>{t("cycle.area")}</dt><dd>{t("cycle.areaValue")}</dd></div>
            <div><dt>{t("cycle.offer")}</dt><dd>{t("cycle.offerValue")}</dd></div>
            <div><dt>{t("cycle.reach")}</dt><dd>{t("cycle.whatsapp")}</dd></div>
          </dl>
        </div>
      );
    case "ads":
      return (
        <div className={styles.adStack}>
          <div className={styles.miniAd}><Image src="/solaride-ad.webp" alt="" width={180} height={225} sizes="120px" /></div>
          <div className={cn(styles.miniAd, styles.miniPoster)} data-tone="dusk"><p>{t("cycle.poster1")}</p></div>
          <div className={cn(styles.miniAd, styles.miniPoster)} data-tone="day"><p>{t("cycle.poster2")}</p></div>
        </div>
      );
    case "approve":
      return (
        <div className={styles.approve}>
          <Image src="/solaride-ad.webp" alt="" width={360} height={450} sizes="200px" />
          <p className={styles.approved}><Check size={16} aria-hidden="true" /> {t("cycle.approved")}</p>
          <p className={styles.approveNote}>{t("cycle.approveNote")}</p>
        </div>
      );
    case "live":
      return (
        <div className={styles.live}>
          <p className={styles.activePill}><span aria-hidden="true" /> {t("cycle.active")}</p>
          <p className={styles.liveBudget}>{t("cycle.perDay")}</p>
          <p className={styles.liveNote}>{t("cycle.liveNote")}</p>
        </div>
      );
    case "chats":
      return (
        <div className={styles.chat}>
          <p className={styles.chatHead}>{t("cycle.whatsapp")}</p>
          <p className={styles.bubbleIn}>{t("cycle.chat1")}</p>
          <p className={styles.bubbleOut}>{t("cycle.chat2")}</p>
          <p className={styles.bubbleIn}>{t("cycle.chat3")}</p>
        </div>
      );
    case "results":
      return (
        <div className={styles.results}>
          <dl>
            <div><dt>{t("cycle.spent")}</dt><dd>{t("cycle.spentValue")}</dd></div>
            <div><dt>{t("cycle.chats")}</dt><dd>{t("cycle.chatsValue")}</dd></div>
            <div><dt>{t("cycle.costPerChat")}</dt><dd>{t("cycle.costValue")}</dd></div>
          </dl>
          <p className={styles.smarter}><RefreshCw size={15} aria-hidden="true" /> {t("cycle.learns")}</p>
        </div>
      );
  }
}

/**
 * The make-and-run loop as phone "stories" built from app-style UI.
 * Example content; reduced motion shows all six stops as a still grid.
 */
/** `fill` drops the phone frame and fills its container (the full-screen phone intro). */
export function AdbrainCycle({ className, showSteps = false, fill = false, words }: { className?: string; showSteps?: boolean; fill?: boolean; words?: SiteWords }) {
  const tn = useNotices();
  const t = siteTranslator(words);
  const title = (id: StopId) => t(`cycle.stop.${id}`);
  const [index, setIndex] = useState(0);
  const [held, setHeld] = useState(false);
  const [stopped, setStopped] = useState(false);
  const paused = held || stopped;
  const stop = STOPS[index];
  const go = (next: number) => setIndex((next + STOPS.length) % STOPS.length);

  return (
    <div className={cn(styles.cycle, showSteps && styles.withSteps, fill && styles.fill, className)}>
      <div
        role="region"
        aria-roledescription="carousel"
        aria-label={tn("labels.howItWorks")}
        className={cn(styles.stories, paused && styles.paused)}
        onPointerEnter={(event) => { if (event.pointerType === "mouse") setHeld(true); }}
        onPointerLeave={() => setHeld(false)}
        onPointerDown={() => setHeld(true)}
        onPointerUp={(event) => { if (event.pointerType !== "mouse") setHeld(false); }}
        onPointerCancel={() => setHeld(false)}
        onFocus={(event) => { if (event.target.matches(":focus-visible")) setHeld(true); }}
        onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setHeld(false); }}
      >
        <div className={styles.progress} aria-hidden="true">
          {STOPS.map((item, i) => (
            <span key={item.id} className={i < index ? styles.done : undefined}>
              {i === index && <i key={index} onAnimationEnd={() => go(index + 1)} />}
            </span>
          ))}
        </div>
        <div className={styles.top}>
          <p className={styles.example}>{t("cycle.example")}</p>
          <button type="button" className={styles.pause} onClick={() => setStopped(!stopped)} aria-label={stopped ? t("cycle.play") : t("cycle.pause")}>
            {stopped ? <Play size={14} aria-hidden="true" /> : <Pause size={14} aria-hidden="true" />}
          </button>
        </div>
        <div className={styles.stop} aria-live={paused ? "polite" : "off"} aria-atomic="true">
          <p className={styles.stopTitle}><span className="sr-only">{t("cycle.step", { n: index + 1, total: STOPS.length })}</span>{title(stop.id)}</p>
          <div key={stop.id} className={styles.screen}><Screen id={stop.id} t={t} /></div>
        </div>
        <button type="button" className={styles.prev} onClick={() => go(index - 1)} aria-label={tn("labels.previousStep")} />
        <button type="button" className={styles.next} onClick={() => go(index + 1)} aria-label={tn("labels.nextStep")} />
      </div>
      {showSteps && (
        <ol className={styles.steps}>
          {STOPS.map((item, i) => (
            <li key={item.id}>
              <button type="button" aria-current={i === index ? "step" : undefined} onClick={() => setIndex(i)}><span aria-hidden="true">{i + 1}</span>{title(item.id)}</button>
            </li>
          ))}
        </ol>
      )}
      <div className={styles.still}>
      <p className={styles.example}>{t("cycle.example")}</p>
      <ol aria-label={tn("labels.howItWorksExample")}>
        {STOPS.map((item) => (
          <li key={item.id}>
            <p className={styles.stopTitle}>{title(item.id)}</p>
            <div className={styles.screen}><Screen id={item.id} t={t} /></div>
          </li>
        ))}
      </ol>
      </div>
    </div>
  );
}
