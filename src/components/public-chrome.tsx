import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Brain } from "lucide-react";
import { LEGAL_LINKS } from "@/lib/legal-links";
import { SIGN_IN_HREF } from "@/lib/site";
import { siteTranslator, type SiteWords } from "@/i18n/site-words";
import styles from "./public-chrome.module.css";

/** #2748: the one header every public page uses; only the right-hand action and optional nav links differ. */
export function PublicHeader({ action = "signin", nav, words }: { action?: "signin" | "home"; nav?: ReactNode; words?: SiteWords }) {
  const t = siteTranslator(words);
  return (
    <header className={styles.header}>
      <Link href="/" prefetch={false} aria-label={t("chrome.home")} className={styles.logo}><Brain aria-hidden="true" size={26} /> AdBrain</Link>
      <nav aria-label={t("chrome.mainNav")}>
        {nav}
        {action === "signin"
          ? <Link href={SIGN_IN_HREF} className={`${styles.action} ${styles.signIn}`}>{t("chrome.signIn")} <ArrowRight aria-hidden="true" size={16} /></Link>
          : <Link href="/" prefetch={false} className={`${styles.action} ${styles.home}`}><ArrowLeft aria-hidden="true" size={16} /> {t("chrome.backHome")}</Link>}
      </nav>
    </header>
  );
}

/** #2748: the one footer every public page uses: Guides and the legal links, each a 44px target. */
export function PublicFooter({ words }: { words?: SiteWords }) {
  const t = siteTranslator(words);
  return (
    <footer className={styles.footer}>
      <span>AdBrain</span>
      <nav aria-label={t("chrome.legalNav")}>
        <Link href="/guides">{t("chrome.guides")}</Link>
        {LEGAL_LINKS.map((link) => <Link key={link.href} href={link.href}>{link.label}</Link>)}
      </nav>
    </footer>
  );
}
