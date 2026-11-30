"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { EVENT_ART_BG, EVENT_ILLUSTRATIONS } from "@/components/admin/EventMark";
import { EventSchedule } from "@/components/events/EventSchedule";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { fileUrl } from "@/lib/api";
import { formatRupiah } from "@/lib/format";
import { useTranslation } from "@/lib/i18n";
import { levelText } from "@/lib/student-home";
import { waHref } from "@/lib/site-config";
import type { EventIllustration, EventTone, PublicEdition, PublicEvent } from "@/lib/types";

function EventArt({ event }: { event: PublicEvent }) {
  const { t } = useTranslation();
  const tone = (event.tone in EVENT_ART_BG ? event.tone : "brand") as EventTone;
  const Icon = (EVENT_ILLUSTRATIONS.find((i) => i.value === (event.illustration as EventIllustration)) ?? EVENT_ILLUSTRATIONS[4]).icon;
  const logo = fileUrl(event.logo_url);
  const glyph = (event.short_name ?? event.name).slice(0, 1);
  return (
    <div className="relative grid min-h-[240px] place-items-center overflow-hidden" style={{ background: EVENT_ART_BG[tone] }}>
      <span aria-hidden className="pointer-events-none absolute -bottom-10 -right-4 select-none font-display text-[200px] font-extrabold leading-none text-white/15">
        {glyph}
      </span>
      <span className="relative grid size-32 place-items-center overflow-hidden rounded-3xl bg-white/90 text-ink-900 shadow-lg">
        {logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logo} alt="" className="size-full object-contain p-3" />
        ) : (
          <Icon className="size-1/2" aria-hidden />
        )}
      </span>
      <div className="absolute bottom-4 left-4 flex flex-wrap gap-2">
        {event.scope && <GlassChip>{t(event.scope === "international" ? "event_page_scope_international" : "event_page_scope_national")}</GlassChip>}
        {event.levels_label && <GlassChip>{event.levels_label}</GlassChip>}
      </div>
    </div>
  );
}

function GlassChip({ children }: { children: React.ReactNode }) {
  return <span className="rounded-full bg-white/85 px-3 py-1 type-label-sm text-ink-900 backdrop-blur">{children}</span>;
}

function RegisterCta({ editions }: { editions: PublicEdition[] }) {
  const { t } = useTranslation();
  const priceText = (p: number) => (p > 0 ? formatRupiah(p) : t("event_page_free"));
  const levelOf = (ed: PublicEdition) => levelText(ed.stages, ed.grade_min, ed.grade_max, t("grade"));
  if (editions.length === 1) {
    const [ed] = editions;
    const level = levelOf(ed);
    const price = priceText(ed.price);
    const text = level
      ? t("land_story_register").replace("{level}", level).replace("{price}", price)
      : t("land_story_register_plain").replace("{price}", price);
    return (
      <Button asChild size="lg">
        <Link href={`/catalog/${ed.product_id}`}>{text}</Link>
      </Button>
    );
  }
  const prices = editions.map((e) => e.price);
  const min = Math.min(...prices);
  const label = min === Math.max(...prices) ? t("land_story_register_now") : t("land_story_register_from").replace("{price}", priceText(min));
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button size="lg">{label}</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("land_story_pick_title")}</DialogTitle>
          <DialogDescription>{t("land_story_pick_desc")}</DialogDescription>
        </DialogHeader>
        <ul className="grid max-h-[60vh] gap-2 overflow-y-auto">
          {editions.map((ed) => (
            <li key={ed.product_id}>
              <Link
                href={`/catalog/${ed.product_id}`}
                className="flex items-center justify-between gap-3 rounded-xl border border-line px-4 py-3 hover:border-brand-600 hover:bg-brand-50"
              >
                <span className="min-w-0">
                  <b className="block type-label text-ink-900">{ed.title}</b>
                  {levelOf(ed) && <small className="type-caption text-ink-600">{levelOf(ed)}</small>}
                </span>
                <span className="shrink-0 type-label text-ember-700">{priceText(ed.price)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}

export function EventStoryCard({ event }: { event: PublicEvent }) {
  const { t } = useTranslation();
  const label = event.short_name ?? event.name;
  return (
    <article className="grid overflow-hidden rounded-3xl border border-line bg-surface lg:grid-cols-[minmax(260px,0.8fr)_1.6fr]">
      <EventArt event={event} />
      <div className="grid min-w-0 gap-5 p-6 sm:p-8">
        <div>
          <span className="type-overline text-ink-600">{event.full_name}</span>
          <h3 className="mt-1 type-h2 text-ink-900">{label}</h3>
          <p className="mt-1 type-body text-brand-ink">{event.tagline}</p>
        </div>
        {event.story.map((p, i) => (
          <p key={i} className="type-body text-ink-700">
            {p}
          </p>
        ))}
        <EventSchedule schedule={event.schedule} />
        {event.rounds.length > 0 && (
          <div>
            <span className="type-overline text-ink-600">{t("land_story_rounds")}</span>
            <ol className="mt-3 flex flex-wrap gap-2">
              {event.rounds.map((r, i) => (
                <li key={r} className="flex items-center gap-2 rounded-full bg-surface-sunken px-3 py-1 type-label-sm">
                  <span className="grid size-5 place-items-center rounded-full bg-brand-600 text-on-brand type-label-xs">{i + 1}</span>
                  {r}
                </li>
              ))}
            </ol>
          </div>
        )}
        {event.categories.length > 0 && (
          <div>
            <span className="type-overline text-ink-600">{t("land_story_categories")}</span>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {event.categories.map((c) => (
                <div key={c.name} className="rounded-xl border border-line p-3">
                  <b className="type-label">{c.name}</b>
                  <small className="block type-caption text-ink-600">{c.detail}</small>
                </div>
              ))}
            </div>
          </div>
        )}
        {event.facts.length > 0 && (
          <dl className="grid gap-3 sm:grid-cols-3">
            {event.facts.map((f) => (
              <div key={f.label}>
                <dt className="type-caption text-ink-600">{f.label}</dt>
                <dd className="type-label">{f.value}</dd>
              </div>
            ))}
          </dl>
        )}
        <div className="flex flex-wrap gap-3">
          {event.open_editions.length > 0 ? (
            <RegisterCta editions={event.open_editions} />
          ) : (
            <Button asChild size="lg">
              <a href={waHref(t("land_story_ask_wa").replace("{event}", label))} target="_blank" rel="noopener noreferrer">
                {t("land_story_ask")}
              </a>
            </Button>
          )}
          {event.official_url && (
            <Button asChild size="lg" variant="outline">
              <a href={event.official_url} target="_blank" rel="noopener noreferrer">
                {t("land_story_official")}
                <ArrowUpRight />
              </a>
            </Button>
          )}
        </div>
      </div>
    </article>
  );
}
