import Image from "next/image";
import { MessageCircle, ShieldCheck, Timer } from "lucide-react";
import { PublicFooter, PublicHeader } from "@/components/public-chrome";
import { LoginExperience } from "@/components/login-experience";
import { SupportLinkProvider } from "@/components/support-link";
import { supportWhatsAppUrl } from "@/lib/support";
import { safeAuthRedirect } from "@/lib/auth-redirect";
import { NoticesProvider } from "@/i18n/notices";
import { requestWords } from "@/i18n/request-locale";
import styles from "./login.module.css";

export const metadata = {
  title: "Create your account or sign in",
  description:
    "Create a free AdBrain account: make your first Facebook and Instagram ad in about 2 minutes, approve it before any money is spent, and get enquiries on WhatsApp.",
  alternates: { canonical: "/login" },
  // A thin auth page shouldn't compete with the landing in search.
  robots: { index: false, follow: true },
};

const PROMISES = [
  { icon: Timer, title: "Your first ad in about 2 minutes", body: "Tell us about your business. AdBrain writes and designs 3 ads to choose from." },
  { icon: ShieldCheck, title: "You approve before any money is spent", body: "Nothing goes live until you say so, and it stays within the daily limit you set." },
  { icon: MessageCircle, title: "Enquiries come to your WhatsApp", body: "Customers tap the ad and message you directly." },
];

export default async function LoginPage({ searchParams }: { searchParams?: Promise<{ redirect?: string | string[]; error?: string | string[]; mode?: string | string[]; intro?: string | string[] }> }) {
  const params = await searchParams;
  const notices = await requestWords("notices");
  const redirect = params?.redirect;
  // Only a real in-app destination counts; the default /dashboard fallback does not.
  const deepLink = typeof redirect === "string" && safeAuthRedirect(redirect) === redirect;
  return (
    <div className={styles.page}>
      <a href="#sign-in" className={styles.skipLink}>Skip to sign in</a>
      <PublicHeader action="home" />
      <main className={styles.main}>
        <section id="sign-in" tabIndex={-1} aria-labelledby="sign-in-title" className={styles.formColumn}>
          <div className={styles.formInner}>
            {/* #1418: 'Help on WhatsApp' on the failed-sign-in panel, only when the support number is set (#850). */}
            <SupportLinkProvider url={supportWhatsAppUrl(process.env.SUPPORT_WHATSAPP, null)}>
              <NoticesProvider words={notices}>
                <LoginExperience deepLink={deepLink} signIn={params?.mode === "signin"} failedSignIn={Boolean(params?.error)} intro={params?.intro === "1"} />
              </NoticesProvider>
            </SupportLinkProvider>
          </div>
        </section>
        {/* #1417: a failed sign-in shows only what happened and how to finish. */}
        {!params?.error && (
        <aside className={styles.proof} aria-label="What you get">
          <figure className={styles.post}>
            <div className={styles.postHead}>
              <span className={styles.avatar} aria-hidden="true">S</span>
              <span><strong>Solaride</strong><span>Sponsored</span></span>
            </div>
            <p className={styles.postText}>Unsure if your roof can take solar? Free site survey first, plus PM Surya Ghar subsidy help from our team.</p>
            <Image src="/solaride-ad.webp" alt="Solaride ad: a rooftop solar installation at dusk, headline 'Wondering whether your roof is ready?'" width={720} height={900} sizes="300px" loading="eager" className={styles.postImage} />
            <div className={styles.postFoot}><span>Message on WhatsApp</span><span className={styles.cta}>Contact us</span></div>
            <figcaption>A real ad made with AdBrain for Solaride, a rooftop solar installer in Chandigarh.</figcaption>
          </figure>
          <ul className={styles.promises}>
            {PROMISES.map(({ icon: Icon, title, body }) => (
              <li key={title}><Icon size={20} aria-hidden="true" /><div><h2>{title}</h2><p>{body}</p></div></li>
            ))}
          </ul>
        </aside>
        )}
      </main>
      <PublicFooter />
    </div>
  );
}
