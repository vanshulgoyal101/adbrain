import { PageState } from "@/components/page-state";
import { requestWords } from "@/i18n/request-locale";

export default async function AppNotFound() {
  const { messages } = await requestWords("pageStates");
  return <PageState title={messages.notFoundTitle} body={messages.notFoundBody} homeLabel={messages.backHome} />;
}
