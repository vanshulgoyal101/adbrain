import { workflowStatuses, type WorkflowStatus } from "./filters";

export type InboxUrlFilters = { status: WorkflowStatus | "all"; campaign: string };
type Params = Record<string, string | string[] | undefined>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

/** #3315: the Enquiries filters a link carries. Anything unknown means "all", never an error. */
export function parseInboxFilters(params: Params): InboxUrlFilters {
  const status = first(params.status);
  const campaign = first(params.campaign);
  return {
    status: workflowStatuses.find((value) => value === status) ?? "all",
    campaign: campaign && UUID.test(campaign) ? campaign : "",
  };
}

/** The search string with the two filters set or removed; other parameters (such as `log`) stay. */
export function withInboxFilters(search: string, filters: InboxUrlFilters): string {
  const params = new URLSearchParams(search);
  if (filters.status === "all") params.delete("status"); else params.set("status", filters.status);
  if (filters.campaign) params.set("campaign", filters.campaign); else params.delete("campaign");
  const next = params.toString();
  return next ? `?${next}` : "";
}
