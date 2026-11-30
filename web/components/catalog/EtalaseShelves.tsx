"use client";

import { ProductCard } from "@/components/catalog/ProductCard";
import { useTranslation } from "@/lib/i18n";
import type { Product, ProductGrouping } from "@/lib/types";

const GRID = "grid grid-cols-2 gap-[18px] md:grid-cols-3 lg:grid-cols-4";

function Shelf({ title, text, products, priority }: { title: string; text?: string; products: Product[]; priority: boolean }) {
  const { t } = useTranslation();
  return (
    <section aria-label={title} className="flex flex-col gap-4">
      <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-line pb-3">
        <div className="min-w-0">
          <h2 className="type-h2 text-ink-900">{title}</h2>
          {text && <p className="mt-1 type-body-sm text-ink-600">{text}</p>}
        </div>
        <span className="type-label text-ink-600 tabular-nums">{t("catalog_shelf_count").replace("{n}", String(products.length))}</span>
      </header>
      <div data-reveal-grid className={GRID}>
        {products.map((p, i) => (
          <ProductCard key={p.id} product={p} priority={priority && i < 4} className="hover:translate-y-0 hover:shadow-[var(--sh-sm)]" />
        ))}
      </div>
    </section>
  );
}

export function EtalaseShelves({ etalase, products, embedded }: { etalase: ProductGrouping[]; products: Product[]; embedded: boolean }) {
  const { t } = useTranslation();
  const shelves = etalase
    .map((e) => ({ e, items: products.filter((p) => p.grouping_id === e.id).sort((a, b) => (a.grouping_order ?? 0) - (b.grouping_order ?? 0)) }))
    .filter((s) => s.items.length > 0);
  const shelved = new Set(shelves.flatMap((s) => s.items.map((p) => p.id)));
  const rest = products.filter((p) => !shelved.has(p.id));

  return (
    <div className="flex flex-col gap-10">
      {shelves.map(({ e, items }, i) => (
        <Shelf key={e.id} title={e.name} text={e.description} products={items} priority={!embedded && i === 0} />
      ))}
      {rest.length > 0 && <Shelf title={t("catalog_shelf_other")} products={rest} priority={false} />}
    </div>
  );
}
