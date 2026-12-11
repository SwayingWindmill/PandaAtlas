"use client";

/**
 * Registry source: blocks.so command-menu-04.
 * Adapted to ZhiPanda entity search while preserving the registry block's
 * command-dialog, filter row, keyboard navigation, and result-row structure.
 */

import {
  Library,
  MapPin,
  PawPrint,
  Search,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  CommandDialog,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandStatus,
  CommandToolbar,
} from "@/components/ui/command";
import { cn } from "@/lib/utils";

export type ArchiveSearchKind = "panda" | "family" | "place" | "collection";

export interface ArchiveSearchResult {
  id: string;
  kind: ArchiveSearchKind;
  title: string;
  snippet: string;
  meta?: string | null;
  href: string;
}

type Filter = "all" | ArchiveSearchKind;

const kindIcons: Record<ArchiveSearchKind, LucideIcon> = {
  panda: PawPrint,
  family: Users,
  place: MapPin,
  collection: Library,
};

const siteSearchCache = new Map<"zh" | "en", ArchiveSearchResult[]>();
const siteSearchInFlight = new Map<"zh" | "en", Promise<ArchiveSearchResult[]>>();

async function loadLazySiteSearch(locale: "zh" | "en"): Promise<ArchiveSearchResult[]> {
  const cached = siteSearchCache.get(locale);
  if (cached) return cached;
  let pending = siteSearchInFlight.get(locale);
  if (!pending) {
    pending = fetch(`/api/site-search?locale=${locale}`)
      .then(async (response) => {
        if (!response.ok) return [] as ArchiveSearchResult[];
        const payload = (await response.json()) as { searchResults?: ArchiveSearchResult[] };
        const items = Array.isArray(payload.searchResults) ? payload.searchResults : [];
        siteSearchCache.set(locale, items);
        return items;
      })
      .catch(() => [] as ArchiveSearchResult[])
      .finally(() => {
        siteSearchInFlight.delete(locale);
      });
    siteSearchInFlight.set(locale, pending);
  }
  return pending;
}

export function ArchiveSearch({
  locale,
  results,
  triggerLabel,
}: {
  locale: "zh" | "en";
  results?: ArchiveSearchResult[];
  triggerLabel: string;
}) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState<{ locale: "zh" | "en"; items: ArchiveSearchResult[] } | null>(null);
  const router = useRouter();

  const resolvedResults =
    results ?? (loaded?.locale === locale ? loaded.items : siteSearchCache.get(locale) ?? []);

  const handleOpen = () => {
    setOpen(true);
    if (results !== undefined) return;
    const cached = siteSearchCache.get(locale);
    if (cached) {
      setLoaded({ locale, items: cached });
      return;
    }
    setLoading(true);
    void loadLazySiteSearch(locale)
      .then((items) => {
        setLoaded({ locale, items });
      })
      .finally(() => {
        setLoading(false);
      });
  };

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={handleOpen}
        className="h-11 min-w-11 gap-2 rounded-full border-0 bg-[var(--pa-color-surface-subtle)] px-3 text-[var(--pa-color-ink)] shadow-none hover:bg-[var(--pa-color-surface-hover)] xl:px-4"
        aria-label={triggerLabel}
      >
        <Search className="size-4" aria-hidden="true" />
        <span className="hidden xl:inline">{triggerLabel}</span>
      </Button>

      <GlobalArchiveSearch
        locale={locale}
        open={open}
        onOpenChange={setOpen}
        onSelect={(result) => {
          setOpen(false);
          router.push(result.href as Route);
        }}
        loading={loading && resolvedResults.length === 0}
        results={resolvedResults}
      />
    </>
  );
}

export function GlobalArchiveSearch({
  locale,
  open,
  onOpenChange,
  onSelect,
  loading = false,
  results,
}: {
  locale: "zh" | "en";
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (result: ArchiveSearchResult) => void;
  loading?: boolean;
  results: ArchiveSearchResult[];
}) {
  const zh = locale === "zh";
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const needle = query.trim().toLocaleLowerCase();
  const filters: { value: Filter; label: string }[] = [
    { value: "all", label: zh ? "全部" : "All" },
    { value: "panda", label: zh ? "熊猫" : "Pandas" },
    { value: "family", label: zh ? "家族" : "Families" },
    { value: "place", label: zh ? "地点" : "Places" },
    { value: "collection", label: zh ? "专题" : "Collections" },
  ];

  const matches = results.filter(
    (result) =>
      (filter === "all" || result.kind === filter)
      && `${result.title} ${result.snippet} ${result.meta ?? ""}`
        .toLocaleLowerCase()
        .includes(needle),
  );

  const displayedResults = needle
    ? matches
    : (filter === "all" ? results : matches).slice(0, 10);
  const hasListboxItems = displayedResults.length > 0 || Boolean(needle);
  const showVisibleStatus = loading || (Boolean(needle) && !matches.length);
  const statusMessage = loading
    ? (zh ? "正在加载搜索…" : "Loading search…")
    : needle && !matches.length
      ? (zh ? `没有找到“${query}”` : `No results for “${query}”`)
      : needle
        ? (zh ? `找到 ${matches.length} 个结果` : `${matches.length} ${matches.length === 1 ? "result" : "results"}`)
        : "";

  const reset = () => {
    setQuery("");
    setFilter("all");
  };

  return (
    <CommandDialog
      className="top-1/2 -translate-y-1/2 rounded-[var(--pa-radius-lg)] sm:max-w-[720px]"
      commandProps={{ shouldFilter: false }}
      description={zh ? "搜索熊猫、家族、地点和专题" : "Search pandas, families, places, and collections"}
      onOpenChange={(next) => {
        if (!next) reset();
        onOpenChange(next);
      }}
      open={open}
      showCloseButton={false}
      title={zh ? "搜索熊猫世界" : "Search ZhiPanda"}
    >
      <div className="flex h-16 shrink-0 items-center gap-3 border-b-[0.5px] border-[var(--pa-color-line)] px-5">
        <Search className="size-4 shrink-0 text-[var(--pa-color-ink-muted)]" aria-hidden="true" />
        <CommandInput
          bare
          className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-[var(--pa-color-ink-muted)]"
          onValueChange={setQuery}
          placeholder={zh ? "输入熊猫、家族、地点或专题..." : "Search pandas, families, places, or collections..."}
          value={query}
        />
        {query ? (
          <button
            className="min-h-11 px-2 text-xs text-[var(--pa-color-ink-muted)] hover:text-[var(--pa-color-ink)]"
            onClick={reset}
            type="button"
          >
            {zh ? "清除" : "Clear"}
          </button>
        ) : null}
        <button
          aria-label={zh ? "关闭搜索" : "Close search"}
          className="flex size-11 items-center justify-center rounded-full text-[var(--pa-color-ink-muted)] hover:bg-[var(--pa-color-surface-subtle)] hover:text-[var(--pa-color-ink)]"
          onClick={() => onOpenChange(false)}
          type="button"
        >
          <X className="size-5" aria-hidden="true" />
        </button>
      </div>

      <CommandToolbar
        aria-label={zh ? "搜索类型筛选" : "Search result filters"}
        className="flex gap-1 overflow-x-auto border-b-[0.5px] border-[var(--pa-color-line)] bg-[var(--pa-color-canvas)] px-5 py-3"
      >
        {filters.map((option) => {
          const selected = option.value === filter;
          return (
            <button
              aria-pressed={selected}
              className={cn(
                "min-h-9 whitespace-nowrap rounded-full px-3 text-xs font-semibold",
                selected
                  ? "bg-[var(--pa-color-accent)] text-[var(--pa-color-on-accent)]"
                  : "text-[var(--pa-color-ink-muted)] hover:bg-[var(--pa-color-surface-subtle)] hover:text-[var(--pa-color-ink)]",
              )}
              key={option.value}
              onClick={() => setFilter(option.value)}
              type="button"
            >
              {option.label}
            </button>
          );
        })}
      </CommandToolbar>

      <CommandStatus
        className={cn(
          showVisibleStatus ? "py-6 text-center text-base" : "sr-only",
          loading && "text-[var(--pa-color-ink-muted)]",
        )}
      >
        {statusMessage}
      </CommandStatus>

      {hasListboxItems ? (
        <CommandList className="max-h-[28rem] pb-3">
          {displayedResults.length > 0 ? (
            <CommandGroup
              heading={needle ? (zh ? "搜索结果" : "Search results") : (zh ? "从这里开始" : "Start here")}
              className="p-0 [&_[data-slot=command-group-heading]]:px-5 [&_[data-slot=command-group-heading]]:py-3 [&_[data-slot=command-group-heading]]:font-normal [&_[data-slot=command-group-heading]]:text-xs"
            >
              {displayedResults.map((result) => (
                <ArchiveResultRow key={result.id} result={result} needle={needle} onSelect={onSelect} />
              ))}
            </CommandGroup>
          ) : null}

          {needle ? (
            <CommandGroup className="p-0">
              <CommandItem
                className="mx-2 min-h-12 gap-3 rounded-[var(--pa-radius-sm)] px-3 py-2 text-base"
                onSelect={() => onSelect({
                  id: "search-page",
                  kind: "collection",
                  title: query.trim(),
                  snippet: "",
                  href: `/${locale}/search?${new URLSearchParams({ q: query.trim() })}`,
                })}
                value="search-page"
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[var(--pa-color-surface-subtle)] text-[var(--pa-color-ink-muted)]">
                  <Search className="size-4" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1 truncate text-[var(--pa-color-ink)]">
                  {zh ? `在搜索页查看“${query.trim()}”的全部结果` : `See all results for “${query.trim()}”`}
                </span>
              </CommandItem>
            </CommandGroup>
          ) : null}
        </CommandList>
      ) : null}
    </CommandDialog>
  );
}

export function ArchiveResultRow({
  result,
  needle,
  onSelect,
  asLink = false,
}: {
  result: ArchiveSearchResult;
  needle?: string;
  onSelect: (result: ArchiveSearchResult) => void;
  asLink?: boolean;
}) {
  const Icon = kindIcons[result.kind];
  const content = (
    <>
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[var(--pa-color-surface-subtle)] text-[var(--pa-color-ink-muted)]">
        <Icon className="size-4" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium leading-5 text-[var(--pa-color-ink)]">
          <Highlight needle={needle} text={result.title} />
        </span>
        <span className="block truncate pt-0.5 text-xs text-[var(--pa-color-ink-muted)]">
          <Highlight needle={needle} text={result.snippet} />
        </span>
      </span>
      {result.meta ? (
        <span className="hidden shrink-0 pl-4 text-xs text-[var(--pa-color-ink-muted)] sm:block">
          {result.meta}
        </span>
      ) : null}
    </>
  );

  return (
    <CommandItem
      asChild={asLink}
      className="mx-2 min-h-14 gap-3 rounded-[var(--pa-radius-sm)] px-3 py-2 text-base"
      onSelect={() => onSelect(result)}
      value={result.id}
    >
      {asLink ? <Link href={result.href as Route}>{content}</Link> : content}
    </CommandItem>
  );
}

export function Highlight({ text, needle }: { text: string; needle?: string }) {
  const start = needle ? text.toLocaleLowerCase().indexOf(needle) : -1;
  if (!needle || start === -1) return text;
  const end = start + needle.length;

  return (
    <>
      {text.slice(0, start)}
      <mark className="bg-transparent font-semibold text-[var(--pa-color-ink)]">
        {text.slice(start, end)}
      </mark>
      {text.slice(end)}
    </>
  );
}
