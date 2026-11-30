"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Layers } from "lucide-react";
import { ProductCard, TONES, TYPE_META, type CardTone } from "@/components/catalog/ProductCard";
import { useTranslation } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import type { Product, ProductGrouping } from "@/lib/types";

export const SHELF_GRID = "grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5";
const OTHER_ID = "shelf-other";

interface ShelfData {
  id: string;
  title: string;
  text?: string;
  items: Product[];
  tone: CardTone;
}

const NEUTRAL_TONE: CardTone = ["#9aa6c4", "#5d6b8f"];
const gradient = ([a, b]: CardTone) => `linear-gradient(135deg, ${a}, ${b})`;

function ToneTile({ shelf, className }: { shelf: ShelfData; className: string }) {
  const { Icon } = TYPE_META[shelf.items[0]?.type ?? "merchandise"];
  return (
    <span className={cn("flex shrink-0 items-center justify-center text-white", className)} style={{ background: gradient(shelf.tone) }}>
      <Icon className="size-1/2" strokeWidth={1.75} aria-hidden />
    </span>
  );
}

function Shelf({ shelf, priority }: { shelf: ShelfData; priority: boolean }) {
  const { t } = useTranslation();
  return (
    <section id={shelf.id} aria-label={shelf.title} className="flex scroll-mt-40 flex-col gap-4">
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-line pb-3">
        <div className="flex min-w-0 items-center gap-3">
          <ToneTile shelf={shelf} className="size-10 rounded-xl" />
          <div className="min-w-0">
            <h2 className="type-h2 text-ink-900">{shelf.title}</h2>
            {shelf.text && <p className="type-body-sm text-ink-600">{shelf.text}</p>}
          </div>
        </div>
        <span className="type-label text-ink-600 tabular-nums">{t("catalog_shelf_count").replace("{n}", String(shelf.items.length))}</span>
      </header>
      <div data-reveal-grid className={SHELF_GRID}>
        {shelf.items.map((p, i) => (
          <ProductCard key={p.id} product={p} tone={shelf.tone} priority={priority && i < 5} className="hover:translate-y-0 hover:shadow-[var(--sh-sm)]" />
        ))}
      </div>
    </section>
  );
}

function useActiveShelf(shelves: ShelfData[]) {
  const [active, setActive] = useState(shelves[0]?.id);
  const ids = shelves.map((s) => s.id).join("|");

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        const hit = entries.filter((e) => e.isIntersecting).sort((x, y) => x.boundingClientRect.top - y.boundingClientRect.top)[0];
        if (hit) setActive(hit.target.id);
      },
      { rootMargin: "-160px 0px -60% 0px" },
    );
    for (const id of ids.split("|")) {
      const node = document.getElementById(id);
      if (node) io.observe(node);
    }
    return () => io.disconnect();
  }, [ids]);

  const jump = (id: string) => {
    setActive(id);
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  return { active, jump };
}

function ShelfLegend({ shelves, active, onJump }: { shelves: ShelfData[]; active?: string; onJump: (id: string) => void }) {
  const { t } = useTranslation();
  const total = shelves.reduce((n, s) => n + s.items.length, 0);
  return (
    <nav
      aria-label={t("catalog_shelf_nav")}
      className="sticky top-28 hidden self-start rounded-2xl border border-line bg-gradient-to-b from-brand-50 to-surface p-3 shadow-[var(--sh-sm)] lg:block"
    >
      <div className="mb-3 flex items-center gap-2.5 px-1">
        <span className="flex size-8 items-center justify-center rounded-lg bg-brand-600 text-white">
          <Layers className="size-4" aria-hidden />
        </span>
        <div className="min-w-0 leading-tight">
          <p className="type-label text-ink-900">{t("catalog_shelf_nav")}</p>
          <p className="text-xs text-ink-600 tabular-nums">{t("catalog_shelf_count").replace("{n}", String(total))}</p>
        </div>
      </div>
      <ul className="flex flex-col gap-1">
        {shelves.map((s) => {
          const on = active === s.id;
          return (
            <li key={s.id}>
              <button
                type="button"
                aria-current={on ? "true" : undefined}
                onClick={() => onJump(s.id)}
                className={cn(
                  "flex w-full items-center gap-2.5 rounded-xl border px-2 py-1.5 text-left text-sm transition-all",
                  on ? "border-transparent bg-surface font-semibold text-ink-900 shadow-[var(--sh-sm)]" : "border-transparent text-ink-700 hover:bg-surface/70",
                )}
                style={on ? { boxShadow: `0 0 0 1.5px ${s.tone[1]}, 0 6px 14px -8px ${s.tone[1]}` } : undefined}
              >
                <ToneTile shelf={s} className="size-7 rounded-lg" />
                <span className="min-w-0 flex-1 leading-tight">{s.title}</span>
                <span className="shrink-0 rounded-full bg-ink-900/5 px-2 text-xs tabular-nums text-ink-600">{s.items.length}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function ShelfNav({ shelves, active, onJump }: { shelves: ShelfData[]; active?: string; onJump: (id: string) => void }) {
  const { t } = useTranslation();
  const rail = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: false, end: false });

  useEffect(() => {
    const el = rail.current;
    if (!el) return;
    const update = () => setEdges({ start: el.scrollLeft > 4, end: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 });
    update();
    el.addEventListener("scroll", update, { passive: true });
    const ro = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(update);
    ro?.observe(el);
    return () => {
      el.removeEventListener("scroll", update);
      ro?.disconnect();
    };
  }, [shelves.length]);

  useEffect(() => {
    // Scroll only the rail: element.scrollIntoView also moves the window and fights the jump's own smooth scroll.
    const r = rail.current;
    const pill = r?.querySelector<HTMLElement>('[aria-current="true"]');
    if (r && pill && (pill.offsetLeft < r.scrollLeft || pill.offsetLeft + pill.offsetWidth > r.scrollLeft + r.clientWidth)) {
      r.scrollTo({ left: pill.offsetLeft - 48, behavior: "smooth" });
    }
  }, [active]);

  const step = (dir: 1 | -1) => rail.current?.scrollBy({ left: dir * 240, behavior: "smooth" });
  const arrow = "flex size-9 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink-900 shadow-[var(--sh-sm)] transition-opacity disabled:pointer-events-none disabled:opacity-30";

  return (
    <nav aria-label={t("catalog_shelf_nav")} className="sticky top-24 z-10 -mx-1 lg:hidden flex items-center gap-2 rounded-full bg-surface/90 px-1 py-1 backdrop-blur-[8px]">
      <button type="button" className={arrow} aria-label={t("catalog_shelf_prev")} disabled={!edges.start} onClick={() => step(-1)}>
        <ChevronLeft className="size-4" aria-hidden />
      </button>
      <div ref={rail} className="relative flex min-w-0 flex-1 gap-2 overflow-x-auto p-0.5 [scrollbar-width:none]">
        {shelves.map((s) => (
          <button
            key={s.id}
            type="button"
            aria-current={active === s.id ? "true" : undefined}
            onClick={() => onJump(s.id)}
            className={cn(
              "type-label inline-flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-[var(--radius-pill)] border-[1.5px] px-4",
              active === s.id ? "border-brand-600 bg-brand-600 text-white" : "border-line bg-surface text-ink-900 hover:border-brand-600",
            )}
          >
            <span aria-hidden className="size-2.5 rounded-full" style={{ background: gradient(s.tone) }} />
            {s.title}
            <span className={cn("tabular-nums text-xs", active === s.id ? "text-white/80" : "text-ink-600")}>{s.items.length}</span>
          </button>
        ))}
      </div>
      <button type="button" className={arrow} aria-label={t("catalog_shelf_next")} disabled={!edges.end} onClick={() => step(1)}>
        <ChevronRight className="size-4" aria-hidden />
      </button>
    </nav>
  );
}

export function EtalaseShelves({ etalase, products, embedded }: { etalase: ProductGrouping[]; products: Product[]; embedded: boolean }) {
  const { t } = useTranslation();
  const shelves: ShelfData[] = etalase
    .map((e) => ({
      id: `shelf-${e.id}`,
      title: e.name,
      text: e.description,
      items: products.filter((p) => p.grouping_id === e.id).sort((a, b) => (a.grouping_order ?? 0) - (b.grouping_order ?? 0)),
      tone: NEUTRAL_TONE,
    }))
    .filter((s) => s.items.length > 0)
    .map((s, i) => ({ ...s, tone: TONES[i % TONES.length] }));
  const shelved = new Set(shelves.flatMap((s) => s.items.map((p) => p.id)));
  const rest = products.filter((p) => !shelved.has(p.id));
  if (rest.length > 0) shelves.push({ id: OTHER_ID, title: t("catalog_shelf_other"), items: rest, tone: NEUTRAL_TONE });

  const { active, jump } = useActiveShelf(shelves);
  const nav = shelves.length > 1 && !embedded;

  return (
    <div className={cn("flex flex-col gap-6", nav && "lg:grid lg:grid-cols-[212px_minmax(0,1fr)] lg:items-start lg:gap-8")}>
      {nav && <ShelfNav shelves={shelves} active={active} onJump={jump} />}
      {nav && <ShelfLegend shelves={shelves} active={active} onJump={jump} />}
      <div className="flex min-w-0 flex-col gap-10">
        {shelves.map((s, i) => (
          <Shelf key={s.id} shelf={s} priority={!embedded && i === 0} />
        ))}
      </div>
    </div>
  );
}
