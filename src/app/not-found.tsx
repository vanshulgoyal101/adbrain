import { PageState } from "@/components/page-state";
import { requestWords } from "@/i18n/request-locale";

export default async function NotFound() {
  const { messages } = await requestWords("pageStates");
  return (
    <PageState fullScreen title={messages.notFoundTitle} body={messages.notFoundBody} homeLabel={messages.backHome}
      mark={<p className="text-5xl font-bold text-blue-600">404</p>} />
  );
}
