import { cookies } from "next/headers";
import { unstable_rethrow } from "next/navigation";
import { BUSINESS_ACCESS_ERRORS, LOCALE_COOKIE, namespaceMessages, ownerErrorIn, toLocale, type AppLocale, type OwnerErrorKey, type OwnerErrorValues } from "@/i18n/locale";
import type { Words } from "@/i18n/words";
import type { SetupWords } from "@/i18n/setup-words";

/** #1641: whether the owner has picked a language on this browser (step 1 offers the choice until then). */
export async function localeChosen(): Promise<boolean> {
  try {
    return Boolean((await cookies()).get(LOCALE_COOKIE)?.value);
  } catch (error) {
    unstable_rethrow(error);
    return true;
  }
}

/** #1438: one namespace's words in the owner's language, for a client component (only that language ships). */
export async function requestWords<Namespace extends Parameters<typeof namespaceMessages>[1]>(namespace: Namespace): Promise<Words<Namespace>> {
  const locale = await requestLocale();
  return { locale, messages: namespaceMessages(locale, namespace) };
}

/** #1438: the app language the owner picked in Settings; English when unset or unreadable. */
export async function requestLocale(): Promise<AppLocale> {
  try {
    return toLocale((await cookies()).get(LOCALE_COOKIE)?.value);
  } catch (error) {
    unstable_rethrow(error);
    return "en";
  }
}

/** #2305: an API route's error in the owner's language (the same cookie as pages); English outside a request. */
export async function ownerError(key: OwnerErrorKey, values?: OwnerErrorValues): Promise<string> {
  return ownerErrorIn(await requestLocale(), key, values);
}

/** #3390: a business-access refusal in the owner's language by its code, never the English `message`. */
export async function ownerAccessError(error: { code: keyof typeof BUSINESS_ACCESS_ERRORS }): Promise<string> {
  return ownerError(BUSINESS_ACCESS_ERRORS[error.code]);
}

/** #2312: a synchronous `ownerError` for one request, for routes that refuse from inside callbacks. */
export async function ownerWords(): Promise<(key: OwnerErrorKey, values?: OwnerErrorValues) => string> {
  const locale = await requestLocale();
  return (key, values) => ownerErrorIn(locale, key, values);
}

/** #1438: the first-ad setup's words in the owner's language, for the three step pages to pass to their client step. */
export function setupWords(): Promise<SetupWords> {
  return requestWords("setup");
}
