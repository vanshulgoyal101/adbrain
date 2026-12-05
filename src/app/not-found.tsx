import { PageState } from "@/components/page-state";
import { requestLocale } from "@/i18n/request-locale";
import { pageStateWords } from "@/i18n/page-state-words";

export default async function NotFound() {
  const messages = pageStateWords(await requestLocale());
  return (
    <PageState fullScreen title={messages.notFoundTitle} body={messages.notFoundBody} homeLabel={messages.backHome}
      mark={<p className="text-5xl font-bold text-blue-600">404</p>} />
  );
}
