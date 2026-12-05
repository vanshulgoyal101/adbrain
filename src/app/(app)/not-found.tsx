import { PageState } from "@/components/page-state";
import { requestLocale } from "@/i18n/request-locale";
import { pageStateWords } from "@/i18n/page-state-words";

export default async function AppNotFound() {
  const messages = pageStateWords(await requestLocale());
  return <PageState title={messages.notFoundTitle} body={messages.notFoundBody} homeLabel={messages.backHome} />;
}
