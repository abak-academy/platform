"use client";

import Link from "next/link";
import { ArrowRight, Award, Book, ClipboardList, Package, PlayCircle } from "lucide-react";
import type { Product, ProductType } from "@/lib/types";
import { formatRating, formatRupiah, formatSoldCount, SOLD_COUNT_MIN } from "@/lib/format";
import { fileUrl } from "@/lib/api";
import { levelText } from "@/lib/student-home";
import { useTranslation } from "@/lib/i18n";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export const TYPE_META: Record<ProductType, { label: string; Icon: typeof Book }> = {
  book: { label: "Buku", Icon: Book },
  course: { label: "Kursus", Icon: PlayCircle },
  exam: { label: "Ujian", Icon: ClipboardList },
  merchandise: { label: "Merchandise", Icon: Package },
  medal: { label: "Medali", Icon: Award },
};

export type CardTone = readonly [string, string];

// [light, dark] pair per tone, same palette as the event art.
export const TONES: CardTone[] = [
  ["#f59a6b", "#e2683c"],
  ["#6e7cee", "#3d4ddb"],
  ["#4cc3b2", "#1e978a"],
  ["#6fa2f2", "#2f6fde"],
  ["#ec7ea4", "#c23b6b"],
];
const GOLD: CardTone = ["#f5c868", "#e3a131"];

export function toneFor(product: Product): CardTone {
  if (product.type === "medal") return GOLD;
  let h = 0;
  for (const ch of product.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return TONES[h % TONES.length];
}

const PHYSICAL: ProductType[] = ["book", "merchandise", "medal"];

export interface ProductCardProps {
  product: Product;
  className?: string;
  priority?: boolean;
  /** Overrides the id-derived tone, so a shelf's cards share its colour. */
  tone?: CardTone;
}

export function ProductCard({ product, className, priority = false, tone }: ProductCardProps) {
  const { t } = useTranslation();
  const { label, Icon } = TYPE_META[product.type];
  const cover = fileUrl(product.image_url);
  const [a, b] = tone ?? toneFor(product);
  const eyebrow = levelText(product.stages ?? [], product.grade_min ?? null, product.grade_max ?? null, t("grade"));
  const stock = product.stock;
  const showStock = PHYSICAL.includes(product.type) && stock !== undefined;
  const stockText = !showStock ? "" : stock === 0 ? t("catalog_stock_out") : t(stock! < 5 ? "catalog_stock_left" : "catalog_stock").replace("{n}", String(stock));

  const social = [
    (product.rating_count ?? 0) > 0 ? `★ ${formatRating(product.rating_avg ?? 0)}` : "",
    (product.sold_count ?? 0) >= SOLD_COUNT_MIN ? t("review_sold").replace("{n}", formatSoldCount(product.sold_count!)) : "",
  ].filter(Boolean).join(" · ");

  return (
    <Link
      href={`/catalog/${product.id}`}
      className={cn(
        "group flex flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-[var(--sh-sm)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[var(--sh-md)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        className,
      )}
    >
      <div
        data-testid="product-cover"
        className="relative flex aspect-square items-center justify-center overflow-hidden"
        style={{ background: `color-mix(in srgb, ${b} 14%, white)` }}
      >
        {cover ? (
          <img
            src={cover}
            alt={product.name}
            loading={priority ? "eager" : "lazy"}
            fetchPriority={priority ? "high" : undefined}
            decoding="async"
            className={cn("size-full", product.type === "book" || product.type === "course" ? "object-contain p-3" : "object-cover")}
          />
        ) : (
          <span
            data-testid="product-tile"
            className="flex size-[68px] -rotate-[8deg] items-center justify-center rounded-[22px] text-white transition-transform duration-300 group-hover:rotate-[4deg] group-hover:scale-105"
            style={{ background: `linear-gradient(135deg, ${a}, ${b})`, boxShadow: `0 14px 24px -10px ${b}` }}
          >
            <Icon className="size-8" strokeWidth={1.5} aria-hidden />
          </span>
        )}
        <Badge variant="outline" className="absolute left-2.5 top-2.5 border-transparent bg-white/85 text-ink-900 backdrop-blur-[8px]">
          {label}
        </Badge>
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-3">
        {eyebrow && <p className="truncate font-mono text-[10px] font-semibold uppercase tracking-[.1em] text-ink-600">{eyebrow}</p>}
        <h3 className="line-clamp-2 text-[13px] font-semibold leading-snug text-ink-900">{product.name}</h3>
        {social && <p className="text-[11.5px] text-ink-600">{social}</p>}
        <div className="mt-auto flex items-end justify-between gap-2 pt-2">
          <div className="min-w-0">
            <b className="block font-[family-name:var(--font-display)] text-[15px] font-extrabold text-ink-900">{formatRupiah(product.price)}</b>
            {stockText && <small className={cn("text-[11.5px]", stock! < 5 ? "text-danger" : "text-ink-600")}>{stockText}</small>}
          </div>
          <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white transition-transform duration-300 group-hover:translate-x-0.5">
            <ArrowRight className="size-4" />
          </span>
        </div>
      </div>
    </Link>
  );
}
