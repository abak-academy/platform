"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Search, SearchX } from "lucide-react";
import { EditionCard } from "@/components/catalog/EditionCard";
import { FilterRow } from "@/components/events/FilterRow";
import { PageHead } from "@/components/shell/PageHead";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useEventSeries } from "@/lib/hooks/event-series";
import { useProfile } from "@/lib/hooks/students";
import { useTranslation } from "@/lib/i18n";
import { formatGrade } from "@/lib/grade";
import { missingExamBiodataFields } from "@/lib/profile";
import type { PublicEdition } from "@/lib/types";

const ALL = "all";

const fitsGrade = (ed: PublicEdition, grade: number) =>
  (ed.grade_min == null || grade >= ed.grade_min) && (ed.grade_max == null || grade <= ed.grade_max);

export default function BrowseCompetitionsPage() {
  const { t, lang } = useTranslation();
  const router = useRouter();
  const { data: profile, isLoading: profileLoading } = useProfile();
  const complete = missingExamBiodataFields(profile).length === 0;
  const { data: events, isLoading } = useEventSeries(lang);
  const [fEvent, setFEvent] = useState(ALL);
  const [fScope, setFScope] = useState(ALL);
  const [myGrade, setMyGrade] = useState(true);
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!profileLoading && !complete) router.replace("/profile?next=/exam/browse");
  }, [profileLoading, complete, router]);

  const rows = useMemo(
    () => (events ?? []).flatMap((event) => event.open_editions.map((edition) => ({ event, edition }))),
    [events],
  );
  const grade = profile?.grade;
  const q = query.trim().toLowerCase();
  const filtered = rows.filter(
    (r) =>
      (q === "" || `${r.edition.title} ${r.event.name}`.toLowerCase().includes(q)) &&
      (fEvent === ALL || r.event.slug === fEvent) &&
      (fScope === ALL || r.event.scope === fScope) &&
      (!myGrade || grade == null || fitsGrade(r.edition, grade)),
  );
  const reset = () => {
    setFEvent(ALL);
    setFScope(ALL);
    setMyGrade(false);
    setQuery("");
  };

  if (profileLoading || !complete) return <Skeleton className="h-72 w-full rounded-3xl" />;

  return (
    <>
      <Link href="/exam" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-ink-700 hover:text-brand-700">
        <ArrowLeft className="size-4" aria-hidden />
        {t("browse_back")}
      </Link>
      <PageHead title={t("browse_title")} sub={t("browse_sub")} />
      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-40 rounded-2xl" />
          ))}
        </div>
      ) : (
        <>
          <div className="mb-6 grid gap-3">
            <label className="flex h-[42px] max-w-md items-center gap-2 rounded-[var(--radius-pill)] border border-line bg-surface px-4 text-ink-600 focus-within:border-brand-600">
              <Search className="size-4 shrink-0" aria-hidden />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t("browse_search_placeholder")}
                aria-label={t("browse_search_placeholder")}
                className="min-w-0 flex-1 bg-transparent text-sm text-ink-900 outline-none placeholder:text-ink-600"
              />
            </label>
            <FilterRow
              label={t("event_page_filter_event")}
              value={fEvent}
              options={(events ?? []).filter((e) => e.open_editions.length).map((e) => ({ value: e.slug, label: e.short_name ?? e.name }))}
              onChange={setFEvent}
            />
            <FilterRow
              label={t("event_page_filter_level")}
              value={fScope}
              options={[
                { value: "national", label: t("event_page_scope_national") },
                { value: "international", label: t("event_page_scope_international") },
              ]}
              onChange={setFScope}
            />
            <FilterRow
              label={t("event_page_filter_grade")}
              value={myGrade ? "mine" : ALL}
              options={[{ value: "mine", label: `${t("browse_my_grade")} (${formatGrade(grade)})` }]}
              onChange={(v) => setMyGrade(v === "mine")}
            />
          </div>
          <p className="mb-4 type-label-sm text-ink-600">{t("event_page_count").replace("{n}", String(filtered.length))}</p>
          {filtered.length ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((r) => (
                <div key={r.edition.product_id} className="h-full">
                  <EditionCard event={r.event} edition={r.edition} />
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={SearchX}
              title={t("event_page_empty_title")}
              text={t("event_page_empty_text")}
              action={
                <Button variant="outline" onClick={reset}>
                  {t("event_page_reset")}
                </Button>
              }
            />
          )}
        </>
      )}
    </>
  );
}
