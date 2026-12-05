"use client";

import * as React from "react";
import { Loader2, MapPin, RefreshCw, Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import type { GeoPick } from "@/lib/campaign/editor-targeting";
import { campaignsTranslator, type Words } from "@/i18n/words";
import { cn } from "@/lib/utils";

export function LocationPicker({
  value,
  onChange,
  placeholder,
  tone,
  words,
}: {
  value: GeoPick[];
  onChange: (next: GeoPick[]) => void;
  placeholder: string;
  tone: "include" | "exclude";
  /** #1438: the picker's words in the owner's language; English without. */
  words?: Words<"campaigns">;
}) {
  const t = campaignsTranslator(words);
  const [query, setQuery] = React.useState("");
  const [results, setResults] = React.useState<GeoPick[]>([]);
  const [status, setStatus] = React.useState<"idle" | "loading" | "success" | "error">("idle");
  const [retry, setRetry] = React.useState(0);
  const [activeIndex, setActiveIndex] = React.useState(-1);
  const listId = React.useId();
  const statusId = React.useId();
  const loading = status === "loading";
  const [open, setOpen] = React.useState(false);
  const rootRef = React.useRef<HTMLDivElement>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const searchCache = React.useRef(new Map<string, { results: GeoPick[]; expiresAt: number }>());
  // Set when the user dismisses the list, so a slow in-flight search can't pop
  // it back open underneath them. Cleared as soon as they type again.
  const dismissed = React.useRef(false);

  const dismiss = React.useCallback(() => {
    dismissed.current = true;
    setOpen(false);
  }, []);

  // Close the results dropdown when focus/clicks move outside the picker.
  React.useEffect(() => {
    if (!open) return;
    function onPointerDown(e: PointerEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        dismissed.current = true;
        setOpen(false);
      }
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  React.useEffect(() => {
    const q = query.trim();
    const cacheKey = q.toLowerCase();
    const cached = searchCache.current.get(cacheKey);
    const fresh = cached && cached.expiresAt > Date.now();
    const controller = new AbortController();
    let cancelled = false;
    const t = setTimeout(async () => {
      if (q.length < 2) {
        if (!cancelled) { setResults([]); setStatus("idle"); }
        return;
      }
      if (fresh) {
        setResults(cached.results);
        setStatus("success");
        if (!dismissed.current) setOpen(true);
        return;
      }
      setStatus("loading");
      try {
        const res = await fetch(
          `/api/meta/geo-search?q=${encodeURIComponent(q)}`,
          { signal: AbortSignal.any([controller.signal, AbortSignal.timeout(20_000)]) },
        );
        const data = (await res.json()) as { results?: GeoPick[] };
        if (!res.ok || !Array.isArray(data.results)) throw new Error("Location search failed.");
        if (!cancelled) {
          if (searchCache.current.size >= 20) {
            const oldest = searchCache.current.keys().next().value;
            if (oldest !== undefined) searchCache.current.delete(oldest);
          }
          searchCache.current.set(cacheKey, { results: data.results, expiresAt: Date.now() + 60_000 });
          setResults(data.results);
          setStatus("success");
          if (!dismissed.current) setOpen(true);
        }
      } catch {
        if (!cancelled) {
          setResults([]);
          setStatus("error");
          if (!dismissed.current) setOpen(true);
        }
      }
    }, fresh ? 0 : 300);
    return () => {
      cancelled = true;
      controller.abort();
      clearTimeout(t);
    };
  }, [query, retry]);

  React.useEffect(() => {
    if (open && activeIndex >= 0) {
      document.getElementById(`${listId}-${activeIndex}`)?.scrollIntoView?.({ block: "nearest" });
    }
  }, [activeIndex, listId, open]);

  function add(pick: GeoPick) {
    if (!value.some((v) => v.type === pick.type && v.key === pick.key)) {
      onChange([...value, pick]);
    }
    setQuery("");
    setResults([]);
    setActiveIndex(-1);
    setStatus("idle");
    dismiss();
  }

  function remove(pick: GeoPick) {
    onChange(value.filter((v) => !(v.type === pick.type && v.key === pick.key)));
  }

  const chip =
    tone === "include"
      ? "bg-blue-50 text-blue-800 border-blue-200"
      : "bg-rose-50 text-rose-800 border-rose-200";

  return (
    <div ref={rootRef} className="flex flex-col gap-2" onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) dismiss();
    }}>
      <div className="relative">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Search className="h-4 w-4" />
          )}
        </span>
        <Input
          ref={inputRef}
          id={tone === "include" ? "location-include" : undefined}
          role="combobox"
          aria-label={t(tone === "include" ? "targeting.searchInclude" : "targeting.searchExclude")}
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={open && results.length > 0 ? listId : undefined}
          aria-activedescendant={open && activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined}
          aria-describedby={open && (loading || status === "error" || (status === "success" && results.length === 0)) ? statusId : undefined}
          aria-busy={loading}
          value={query}
          onChange={(e) => {
            dismissed.current = false;
            setQuery(e.target.value);
            setResults([]);
            setActiveIndex(-1);
            const searchable = e.target.value.trim().length >= 2;
            setStatus(searchable ? "loading" : "idle");
            setOpen(searchable);
          }}
          onFocus={() => {
            dismissed.current = false;
            if (status !== "idle") setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape" || (e.key === "Tab" && status !== "error")) dismiss();
            if ((e.key === "ArrowDown" || e.key === "ArrowUp") && results.length > 0) {
              e.preventDefault();
              dismissed.current = false;
              setOpen(true);
              setActiveIndex((current) => e.key === "ArrowDown"
                ? (current + 1) % results.length
                : (current <= 0 ? results.length - 1 : current - 1));
            }
            if (e.key === "Enter" && open) {
              e.preventDefault();
              if (activeIndex >= 0 && results[activeIndex]) add(results[activeIndex]);
            }
          }}
          placeholder={placeholder}
          className="pl-9"
        />
        {open && results.length > 0 && (
          <ul
            id={listId}
            role="listbox"
            aria-label={t(tone === "include" ? "targeting.listInclude" : "targeting.listExclude")}
            className="scrollbar-stable absolute z-30 mt-1 max-h-60 w-full overflow-y-scroll rounded-lg border border-slate-200 bg-white py-1 shadow-lg"
          >
            {results.map((r, index) => (
              <li key={`${r.type}:${r.key}`} role="presentation">
                <button
                  id={`${listId}-${index}`}
                  type="button"
                  role="option"
                  aria-selected={activeIndex === index}
                  tabIndex={-1}
                  onMouseDown={(event) => event.preventDefault()}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => add(r)}
                  className={cn("flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-slate-50", activeIndex === index && "bg-blue-50")}
                >
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  <span className="min-w-0 text-slate-800">
                    <span className="block truncate">{r.name}</span>
                    {r.region && <span className="block truncate text-xs text-slate-500">{r.region}</span>}
                  </span>
                  <span className="ml-auto shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-slate-500">
                    {r.type}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {open && (loading || status === "error" || (status === "success" && results.length === 0)) && (
          <div className="absolute z-30 mt-1 w-full rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-600 shadow-lg">
            <p id={statusId} role="status" className="wrap-break-word">
              {loading ? t("targeting.searching") : status === "error" ? t("targeting.searchUnavailable") : t("targeting.noneFound", { query: query.trim() })}
            </p>
            {status === "error" && (
              <button type="button" className="mt-2 inline-flex items-center gap-1.5 rounded px-2 py-1 font-medium text-blue-700 hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-blue-600"
                onClick={() => { inputRef.current?.focus(); dismissed.current = false; setStatus("loading"); setRetry((current) => current + 1); }}>
                <RefreshCw className="h-3.5 w-3.5" />{t("targeting.retry")}
              </button>
            )}
          </div>
        )}
      </div>
      {value.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {value.map((v) => (
            <span
              key={`${v.type}:${v.key}`}
              className={cn(
                "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium",
                chip,
              )}
            >
              {v.name}
              <button
                type="button"
                aria-label={t("targeting.remove", { name: v.name })}
                onClick={() => remove(v)}
                className="opacity-60 hover:opacity-100"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
