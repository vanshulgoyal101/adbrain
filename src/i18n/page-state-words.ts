// No import from @/i18n/locale: it pulls both message files into the client bundle.
type PageStateLocale = "en" | "hi";
export const PAGE_STATE_LOCALE_COOKIE = "adbrain_lang";

/** Kept out of messages/*.json on purpose: the root error and 404 pages are client bundles on every route, so they carry only these few strings. */
export type PageStateWords = {
  errorTitle: string;
  errorBody: string;
  retry: string;
  signIn: string;
  backHome: string;
  notFoundTitle: string;
  notFoundBody: string;
};

export const PAGE_STATE_WORDS: Record<PageStateLocale, PageStateWords> = {
  en: {
    errorTitle: "Something went wrong",
    errorBody: "An unexpected error occurred. You can try again; if it keeps happening, refresh the page.",
    retry: "Try again",
    signIn: "Sign in",
    backHome: "Back to Home",
    notFoundTitle: "Page not found",
    notFoundBody: "The page you are looking for does not exist or has moved.",
  },
  hi: {
    errorTitle: "कुछ गड़बड़ हो गई",
    errorBody: "अचानक एक समस्या आ गई। फिर कोशिश करें; बार-बार हो तो पेज रिफ़्रेश करें।",
    retry: "फिर कोशिश करें",
    signIn: "साइन इन",
    backHome: "होम पर वापस जाएँ",
    notFoundTitle: "पेज नहीं मिला",
    notFoundBody: "आप जो पेज ढूँढ रहे हैं वह मौजूद नहीं है या हट गया है।",
  },
};

export function pageStateWords(locale: string | null | undefined): PageStateWords {
  return PAGE_STATE_WORDS[locale === "hi" ? "hi" : "en"];
}
