"use client";

import { Search, SlidersHorizontal, X } from "lucide-react";
import { workflowStatuses } from "@/lib/leads/filters";
import type { enquiriesTranslator } from "@/i18n/words";
import type { RefObject } from "react";
import styles from "../lead-inbox.module.css";

/** The All view's search box, the three filters (behind one Filter button on a phone, #376) and the result count. */
export function LeadToolbar({ t, query, setQuery, contactFilter, setContactFilter, status, setStatus, campaign, setCampaign, campaigns, sort, setSort, filtersOpen, setFiltersOpen, activeFilters, hasFilters, realShown, total, loading, showClear, onClear, searchField, exportHref }: {
  t: ReturnType<typeof enquiriesTranslator>;
  query: string; setQuery: (value: string) => void;
  contactFilter: string; setContactFilter: (value: string) => void;
  status: string; setStatus: (value: string) => void;
  campaign: string; setCampaign: (value: string) => void; campaigns: { id: string; name: string }[];
  sort: string; setSort: (value: string) => void;
  filtersOpen: boolean; setFiltersOpen: (update: (open: boolean) => boolean) => void;
  activeFilters: number; hasFilters: boolean; realShown: number; total: number; loading: boolean;
  showClear: boolean; onClear: () => void; searchField: RefObject<HTMLInputElement | null>;
  /** #3324: the filtered list as a CSV. */
  exportHref?: string;
}) {
  return (
    <div>
        <div className={styles.toolbar}>
          <div className={styles.search}>
            <Search size={17} aria-hidden="true" />
            <input ref={searchField} type="search" aria-label={t("list.search")} placeholder={t("list.searchPlaceholder")} value={query} onChange={event => setQuery(event.target.value)} />
            {query && <button type="button" title={t("list.clearSearch")} aria-label={t("list.clearSearch")} onClick={() => setQuery("")}><X size={16} aria-hidden="true" /></button>}
          </div>
          <button type="button" className={styles.filterToggle} aria-label={activeFilters ? t("list.filterSet", { count: activeFilters }) : t("list.filter")} aria-expanded={filtersOpen} aria-controls="enquiry-filters" onClick={() => setFiltersOpen(open => !open)}>
            <SlidersHorizontal size={16} aria-hidden="true" />{t("list.filter")}{activeFilters > 0 && <span className={styles.filterCount}>{activeFilters}</span>}
          </button>
          <div id="enquiry-filters" className={styles.filters} data-open={filtersOpen || undefined}>
          <select aria-label={t("list.contact")} value={contactFilter} onChange={event => setContactFilter(event.target.value)}>
            <option value="all">{t("list.allContacts")}</option><option value="ready">{t("list.hasContact")}</option><option value="missing">{t("list.missingContact")}</option>
          </select>
          <select aria-label={t("list.workflow")} value={status} onChange={event => setStatus(event.target.value)}>
            <option value="all">{t("list.allStatuses")}</option>
            {workflowStatuses.map(value => <option key={value} value={value}>{t(`status.${value}`)}</option>)}
          </select>
          {campaigns.length > 1 && <select aria-label={t("list.campaign")} value={campaign} onChange={event => setCampaign(event.target.value)}>
            <option value="">{t("list.allCampaigns")}</option>
            {campaigns.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>}
          <select aria-label={t("list.sort")} value={sort} onChange={event => setSort(event.target.value)}>
            <option value="newest">{t("list.newest")}</option><option value="oldest">{t("list.oldest")}</option><option value="name">{t("list.byName")}</option>
          </select>
          </div>
        </div>
        <div className={styles.resultRow}>
        <div className={styles.resultCount} data-quiet={hasFilters || realShown < total ? undefined : true}><span role="status">{loading ? t("list.loading") : hasFilters || realShown < total ? t("list.count", { shown: realShown, total: total }) : ""}</span>{hasFilters && showClear && <button type="button" onClick={onClear}>{t("list.clearFilters")}</button>}</div>
        {exportHref && realShown > 0 && <a href={exportHref} download>{t("list.download")}</a>}
        </div>
    </div>
  );
}
