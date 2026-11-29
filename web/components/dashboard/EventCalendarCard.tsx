"use client";

import Link from "next/link";
import { Trophy } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useTranslation } from "@/lib/i18n";
import { calendarRows, type CalendarPhase, type CalendarRow } from "@/lib/student-home";
import type { PublicEvent } from "@/lib/types";
import { DashCard } from "./DashCard";

const TZ = "Asia/Jakarta";
const SM = "px-[13px]";

const CHIP: Record<CalendarPhase, { variant: "live" | "brand" | "gold" | "mute"; key: "stu_home_events_live" | "stu_home_events_open" | "land_story_state_ongoing" | "stu_home_events_soon" | "stu_home_events_done" }> = {
  live: { variant: "live", key: "stu_home_events_live" },
  open: { variant: "brand", key: "stu_home_events_open" },
  ongoing: { variant: "brand", key: "land_story_state_ongoing" },
  soon: { variant: "gold", key: "stu_home_events_soon" },
  closed: { variant: "mute", key: "stu_home_events_done" },
};

function DateTile({ date, lang }: { date: string | null; lang: string }) {
  const locale = lang === "id" ? "id-ID" : "en-US";
  const d = date ? new Date(`${date}T12:00:00+07:00`) : null;
  return (
    <span
      data-testid="event-date"
      className="w-10 flex-none rounded-[10px] bg-surface-sunken py-1 text-center font-mono text-[10.5px] leading-[1.2] font-bold text-ink-600 uppercase"
    >
      <b className="block font-[family-name:var(--font-display)] text-base leading-[1.1] font-extrabold text-ink-900">
        {d ? d.toLocaleDateString(locale, { day: "numeric", timeZone: TZ }) : "—"}
      </b>
      {d && d.toLocaleDateString(locale, { month: "short", timeZone: TZ })}
    </span>
  );
}

function CalendarListRow({ row }: { row: CalendarRow }) {
  const { t, lang } = useTranslation();
  const chip = CHIP[row.phase];
  return (
    <li className="border-t border-line first:border-t-0">
      <Link
        href={`/event#${encodeURIComponent(row.slug)}`}
        className="flex items-center gap-2.5 py-[9px]"
      >
        <DateTile date={row.date} lang={lang} />
        <div className="min-w-0 flex-1">
          <b className="block truncate font-[family-name:var(--font-display)] text-[13px] font-bold text-ink-900">{row.name}</b>
          {row.label && <small className="block truncate text-[11.5px] text-ink-600">{row.label}</small>}
        </div>
        <Badge variant={chip.variant}>{t(chip.key)}</Badge>
      </Link>
    </li>
  );
}

export function EventCalendarCard({
  events,
  isLoading = false,
  isError = false,
}: {
  events: PublicEvent[];
  isLoading?: boolean;
  isError?: boolean;
}) {
  const { t } = useTranslation();
  const rows = calendarRows(events);
  return (
    <DashCard icon={Trophy} tone="gold" title={t("stu_home_events_title")} more={{ href: "/event", label: t("stu_home_events_view_all") }}>
      {isLoading ? (
        <div className="flex flex-col gap-3" data-testid="events-loading">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-11 w-full" />
          ))}
        </div>
      ) : isError ? (
        <p className="type-body-sm text-ink-600">{t("dash_load_failed")}</p>
      ) : rows.length ? (
        <ul className="m-0 flex list-none flex-col p-0">
          {rows.map((row) => (
            <CalendarListRow key={row.slug} row={row} />
          ))}
        </ul>
      ) : (
        <div className="flex flex-col items-start gap-3">
          <p className="mb-2.5 text-ink-600">{t("stu_home_events_empty")}</p>
          <Button asChild size="sm" variant="outline" className={SM}>
            <Link href="/event">{t("stu_home_events_browse")}</Link>
          </Button>
        </div>
      )}
    </DashCard>
  );
}
