"use client";

import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AlertCircle, ChevronRight, ShoppingCart, Minus, Plus } from "lucide-react";
import { toast } from "sonner";

import { useProduct, useProducts } from "@/lib/hooks/products";
import { useEtalase } from "@/lib/hooks/product-groupings";
import { useAddToCart, useCart } from "@/lib/hooks/orders";
import { useProfile } from "@/lib/hooks/students";
import { useCartStore } from "@/stores/cart";
import { useAuthStore } from "@/stores/auth";
import { useGuestCart } from "@/stores/guest-cart";
import { useTranslation } from "@/lib/i18n";
import { formatRating, formatRupiah, formatSoldCount, SOLD_COUNT_MIN } from "@/lib/format";
import { ApiError, fileUrl } from "@/lib/api";
import { digitalConflictMessage } from "@/lib/digital-conflict";
import { missingExamBiodataFields, type ExamBiodataField } from "@/lib/profile";
import type { ProductType } from "@/lib/types";
import { isDigitalType, isPhysicalType } from "@/lib/shipping";
import { levelText } from "@/lib/student-home";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { ProductSpecTable } from "@/components/catalog/ProductSpecTable";
import { ProductCard, TONES, TYPE_META as CARD_META, toneFor } from "@/components/catalog/ProductCard";
import { ShippingEstimate } from "@/components/catalog/ShippingEstimate";
import { RatingStars } from "@/components/catalog/RatingStars";
import { ProductReviews } from "@/components/catalog/ProductReviews";

const TYPE_LABEL_KEY: Record<ProductType, string> = {
  book: "product_type_book",
  course: "product_type_course",
  exam: "product_type_exam",
  merchandise: "product_type_merchandise",
  medal: "product_type_medal",
};

export default function ProductDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { t } = useTranslation();
  const { id } = use(params);
  const router = useRouter();
  const { data: product, isLoading, isError, error, refetch } = useProduct(id);
  const addToCart = useAddToCart();
  const token = useAuthStore((s) => s.token);
  // a guest's 401 on these would hard-navigate to /login
  const { data: cart } = useCart({ enabled: !!token, redirectOn401: false });
  const { data: profile } = useProfile({ enabled: !!token, redirectOn401: false });
  const bumpBadge = useCartStore((s) => s.setCount);
  const [qty, setQty] = useState(1);
  const etalaseList = useEtalase().data;

  if (isLoading) return <DetailSkeleton />;

  if (isError || !product) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 md:px-6">
        <div className="rounded-lg border border-danger/30 bg-danger-bg px-5 py-4 text-sm text-danger">
          <p>{t("product_load_failed")} {(error as Error)?.message}</p>
          <button onClick={() => refetch()} className="mt-2 underline">
            {t("retry")}
          </button>
        </div>
      </div>
    );
  }

  const { Icon } = CARD_META[product.type];
  const cover = fileUrl(product.image_url);
  const shelfIndex = etalaseList?.findIndex((e) => e.id === product.grouping_id) ?? -1;
  const shelf = shelfIndex >= 0 ? etalaseList![shelfIndex] : undefined;
  const shelfTone = shelf ? TONES[shelfIndex % TONES.length] : toneFor(product);
  const level = levelText(product.stages ?? [], product.grade_min ?? null, product.grade_max ?? null, t("grade"));
  const isDigital = isDigitalType(product.type);
  const isPhysical = isPhysicalType(product.type);
  const alreadyInCart = cart?.items?.some((i) => i.product_id === product.id) ?? false;
  const limitedExam = product.type === "exam" && Boolean(product.stock_limited);
  const soldOutExam = limitedExam && product.stock === 0;

  // Warns before checkout instead of only after — the backend still enforces
  // this gate at checkout regardless.
  const missingBiodata =
    product.type === "exam" && token ? missingExamBiodataFields(profile) : [];
  const biodataFieldLabelKeys: Record<ExamBiodataField, "product_biodata_field_school" | "product_biodata_field_grade" | "product_biodata_field_dob"> = {
    school: "product_biodata_field_school",
    grade: "product_biodata_field_grade",
    dob: "product_biodata_field_dob",
  };

  const maxQty = !token && isPhysical ? Math.max(1, Math.min(10, product.stock ?? 0)) : 10;

  const handleAdd = (thenRoute?: () => void) => {
    if (!token) {
      const result = useGuestCart.getState().add(product, isDigital ? 1 : qty);
      if (result === "added") {
        toast.success(t("gcart_toast_added"), {
          description: product.name,
          action: { label: t("gcart_toast_view"), onClick: () => router.push("/cart") },
        });
        thenRoute?.();
      } else if (result === "duplicate") {
        toast.message(t("gcart_already_in_cart"), { description: product.name });
        thenRoute?.();
      } else if (result === "capped") {
        toast.error(t("gcart_out_of_stock"), { description: product.name });
      } else {
        toast.error(t("gcart_full"));
      }
      return;
    }
    if (alreadyInCart) {
      thenRoute?.() ?? router.push("/cart");
      return;
    }
    addToCart.mutate(
      { productId: product.id, qty },
      {
        onSuccess: () => {
          bumpBadge(useCartStore.getState().count + 1);
          toast.success(t("product_added_toast"), {
            description: product.name,
          });
          thenRoute?.();
        },
        onError: (err) => {
          const msg =
            digitalConflictMessage(err, t) ??
            (err instanceof ApiError ? err.message : t("product_add_failed_desc"));
          toast.error(t("product_add_failed_title"), { description: msg });
        },
      },
    );
  };

  const stockLow = isPhysical && (product.stock ?? 0) > 0 && (product.stock ?? 0) < 5;
  const stockValue = isPhysical
    ? product.stock === 0
      ? { text: t("product_sold_out"), danger: true }
      : { text: stockLow ? t("product_stock_low").replace("{n}", String(product.stock)) : t("product_stock_available").replace("{n}", String(product.stock ?? 0)), danger: stockLow }
    : limitedExam
      ? soldOutExam
        ? { text: t("product_sold_out"), danger: true }
        : { text: t("product_stock_available").replace("{n}", String(product.stock ?? 0)), danger: false }
      : null;
  const infoRows: { label: string; value: React.ReactNode; term?: string }[] = [
    { label: t("product_info_type"), value: t(TYPE_LABEL_KEY[product.type] as any) },
    ...(level ? [{ label: t("product_info_level"), value: level }] : []),
    ...(shelf
      ? [{ label: t("product_info_shelf"), value: <span className="inline-flex items-center gap-2"><span aria-hidden className="size-2 rounded-full" style={{ background: `linear-gradient(135deg, ${shelfTone[0]}, ${shelfTone[1]})` }} />{shelf.name}</span> }]
      : []),
    ...(stockValue ? [{ label: t("product_stock_label"), value: <span className={stockValue.danger ? "text-danger" : undefined}>{stockValue.text}</span> }] : []),
    ...(isPhysical
      ? [{ label: t("product_info_delivery"), value: <ShippingEstimate weightGrams={product.weight_grams} qty={qty} /> }]
      : []),
  ];
  const hasDetails = (product.specs ?? []).some((sp) => sp.value.trim() !== "") || Boolean(product.description?.trim());
  const stepper = "flex size-9 items-center justify-center rounded-lg text-ink-600 hover:bg-surface-sunken disabled:opacity-35 disabled:hover:bg-transparent";

  return (
    <div className="mx-auto max-w-public px-6 pt-32 pb-20">
      <PurchaseBarSpace />
      <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-1.5 text-[13px] text-ink-600">
        <button type="button" onClick={() => router.back()} className="font-medium text-ink-900 hover:text-brand-600">
          {t("product_back_catalog")}
        </button>
        {shelf && (
          <>
            <ChevronRight className="size-3.5" aria-hidden />
            <span>{shelf.name}</span>
          </>
        )}
        <ChevronRight className="size-3.5" aria-hidden />
        <span className="min-w-0 max-w-[40ch] truncate">{product.name}</span>
      </nav>

      <div className="flex flex-col gap-6">
        <div className="flex min-w-0 flex-col gap-6">
          <div className="grid grid-cols-1 gap-5 md:grid-cols-[minmax(0,280px)_minmax(0,1fr)] lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)]">
            {/* The frame contains rather than crops: covers are portrait and
                merchandise shots are square. */}
            <div className="md:sticky md:top-28 md:self-start">
              <div
                className="relative mx-auto flex aspect-square w-full max-w-xs md:max-w-none items-center justify-center overflow-hidden rounded-2xl border border-line"
                style={{ background: `color-mix(in srgb, ${shelfTone[1]} 12%, white)` }}
              >
                {cover ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={cover} alt={product.name} className="size-full object-contain p-4" />
                ) : (
                  <span
                    className="flex size-24 -rotate-[8deg] items-center justify-center rounded-[30px] text-white"
                    style={{ background: `linear-gradient(135deg, ${shelfTone[0]}, ${shelfTone[1]})`, boxShadow: `0 20px 32px -14px ${shelfTone[1]}` }}
                  >
                    <Icon className="size-12" strokeWidth={1.5} aria-hidden />
                  </span>
                )}
              </div>
            </div>

            <div className="flex min-w-0 flex-col gap-4 rounded-2xl border border-line bg-surface p-4 md:p-5">
              <div className="flex flex-col gap-2">
                <Badge variant="outline" className="w-fit border-transparent bg-brand-50 text-brand-800">
                  {t(TYPE_LABEL_KEY[product.type] as any)}
                </Badge>
                <h1 className="font-[family-name:var(--font-display)] text-xl font-bold leading-tight tracking-[-0.01em] text-ink-900 md:text-[24px]">
                  {product.name}
                </h1>
                <p className="font-[family-name:var(--font-display)] text-[26px] font-extrabold leading-none text-ember-600">
                  {formatRupiah(product.price)}
                </p>
                {((product.rating_count ?? 0) > 0 || (product.sold_count ?? 0) >= SOLD_COUNT_MIN) && (
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-ink-600">
                    {(product.rating_count ?? 0) > 0 && (
                      <a href="#ulasan" className="inline-flex items-center gap-1.5 hover:text-brand-600">
                        <RatingStars value={product.rating_avg ?? 0} />
                        <b className="font-semibold text-ink-900">{formatRating(product.rating_avg ?? 0)}</b>
                        <span>{t("review_count").replace("{n}", String(product.rating_count))}</span>
                      </a>
                    )}
                    {(product.sold_count ?? 0) >= SOLD_COUNT_MIN && <span>{t("review_sold").replace("{n}", formatSoldCount(product.sold_count!))}</span>}
                  </div>
                )}
              </div>

              <dl className="flex flex-col gap-2 border-t border-line pt-4 text-[13px]">
                {infoRows.map((r, i) => (
                  <div key={`${r.label}-${i}`} className="flex items-baseline gap-4">
                    <dt className="w-20 shrink-0 text-ink-600">{r.label}</dt>
                    <dd className="min-w-0 font-medium text-ink-900">{r.value}</dd>
                  </div>
                ))}
              </dl>

              {missingBiodata.length > 0 && (
                <div className="rounded-xl border border-warning/30 bg-warning-bg p-3">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="mt-0.5 size-4 shrink-0 text-warning" />
                    <div className="text-sm">
                      <p className="font-medium text-ink-900">{t("product_biodata_warning_heading")}</p>
                      <p className="mt-1 text-ink-700">
                        {t("product_biodata_warning_body").replace(
                          "{fields}",
                          missingBiodata.map((f) => t(biodataFieldLabelKeys[f])).join(", "),
                        )}
                      </p>
                      <Link href="/profile" className="mt-2 inline-block text-sm font-semibold text-brand-600 hover:underline">
                        {t("product_biodata_warning_link")}
                      </Link>
                    </div>
                  </div>
                </div>
              )}
              {isDigital && <p className="text-xs text-ink-600">{t("product_digital_single_qty")}</p>}

              {/* One set of controls: a fixed bar below md, the last block of
                  the card from md. Flat, on the card's own surface: no glow,
                  one filled action and one outlined. */}
              <section
                aria-labelledby="product-purchase-heading"
                className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] shadow-[0_-10px_28px_-18px_rgba(20,33,61,.4)] md:static md:z-auto md:border-t md:bg-transparent md:p-0 md:pt-4 md:shadow-none"
              >
                <h2 id="product-purchase-heading" className="sr-only">
                  {t("product_purchase_heading")}
                </h2>
                {/* mobile: stepper | total, then the actions; md: stepper, then
                    total, then the actions; lg: stepper, then total and both
                    actions on one row. */}
                <div className="mx-auto grid max-w-xl grid-cols-2 items-center gap-x-3 gap-y-3 md:mx-0 md:max-w-none md:grid-cols-2 lg:flex lg:flex-wrap lg:items-end lg:justify-end lg:gap-x-4">
                  {!alreadyInCart && !isDigital ? (
                    <div className="flex items-center gap-3 md:col-span-2 lg:col-span-1 lg:flex-col lg:items-start lg:gap-1.5">
                      <span className="hidden text-xs text-ink-600 md:inline md:text-[13px] lg:text-xs">{t("product_qty_label")}</span>
                      <div className="inline-flex items-center rounded-xl border border-line bg-surface p-1 lg:h-10">
                        <button type="button" aria-label={t("product_qty_label")} onClick={() => setQty((q) => Math.max(1, q - 1))} disabled={qty <= 1} className={stepper}>
                          <Minus className="size-4" />
                        </button>
                        <span className="w-8 text-center text-sm font-semibold tabular-nums text-ink-900">{qty}</span>
                        <button type="button" aria-label={t("product_qty_label")} onClick={() => setQty((q) => Math.min(maxQty, q + 1))} disabled={qty >= maxQty} className={stepper}>
                          <Plus className="size-4" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <span className="md:col-span-2 lg:col-span-1" />
                  )}
                  {/* The stepper goes to 10, so what the buyer owes stopped being
                      obvious the moment it left 1. */}
                  <div className="flex flex-col items-end leading-tight md:items-start lg:gap-1.5">
                    <span className="text-xs text-ink-600 md:text-[13px] lg:text-xs">{t("product_total")}</span>
                    <span className="text-lg font-extrabold tabular-nums text-ember-600 md:text-xl lg:flex lg:h-10 lg:items-center">{formatRupiah(product.price * (isDigital ? 1 : qty))}</span>
                  </div>
                  <div className="col-span-2 grid grid-cols-2 gap-2 md:grid-cols-1 lg:col-span-1 lg:flex lg:gap-2">
                    <Button
                      variant="ghost"
                      className="h-11 w-full rounded-xl bg-brand-50 px-3 text-[13px] text-brand-700 hover:bg-brand-100 lg:h-10 lg:w-auto lg:px-4"
                      disabled={addToCart.isPending || (soldOutExam && !alreadyInCart)}
                      onClick={() => alreadyInCart ? router.push("/cart") : handleAdd()}
                    >
                      <ShoppingCart className="hidden size-4 md:block" />
                      {alreadyInCart ? t("product_view_cart") : t("product_add_cart")}
                    </Button>
                    <Button
                      variant="dark"
                      className="h-11 w-full rounded-xl px-3 text-[13px] shadow-none hover:translate-y-0 lg:h-10 lg:w-auto lg:px-5"
                      disabled={addToCart.isPending || soldOutExam}
                      onClick={() => handleAdd(() => router.push("/cart"))}
                    >
                      {t("product_buy_now")}
                    </Button>
                  </div>
                </div>
              </section>
            </div>
          </div>

          {/* Specifications sit above the description on purpose. They answer
              what a buyer checks first — pages, edition, ISBN — and used to be
              stranded below a description that can run several hundred words. */}
          {hasDetails && (
            <section aria-label={t("product_details_heading")} className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5">
              <h2 className="font-[family-name:var(--font-display)] text-base font-bold text-ink-900">{t("product_details_heading")}</h2>
              <ProductSpecTable specs={product.specs} />
              <ProductDescription text={product.description} />
            </section>
          )}

          <ProductReviews productId={product.id} />

          {shelf && <MoreInShelf shelf={shelf} excludeId={product.id} tone={TONES[shelfIndex % TONES.length]} />}
        </div>

      </div>
    </div>
  );
}

function MoreInShelf({ shelf, excludeId, tone }: { shelf: { id: string; name: string }; excludeId: string; tone: (typeof TONES)[number] }) {
  const { t } = useTranslation();
  const { data } = useProducts(undefined, shelf.id);
  const items = (data ?? []).filter((p) => p.id !== excludeId && p.type !== "exam").slice(0, 5);
  if (items.length === 0) return null;
  return (
    <section aria-label={t("product_more_in_shelf").replace("{name}", shelf.name)} className="flex flex-col gap-3">
      <header className="flex items-baseline justify-between gap-3">
        <h2 className="font-[family-name:var(--font-display)] text-base font-bold text-ink-900">{t("product_more_in_shelf").replace("{name}", shelf.name)}</h2>
        <Link href="/catalog" className="text-[13px] font-semibold text-brand-600 hover:underline">
          {t("product_more_in_shelf_all")}
        </Link>
      </header>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {items.map((p) => (
          <ProductCard key={p.id} product={p} tone={tone} />
        ))}
      </div>
    </section>
  );
}

// Descriptions are typed into a plain textarea, so the paragraph breaks the
// admin makes are bare newlines that HTML collapses — whitespace-pre-line keeps
// them. Long copy is clamped because it otherwise pushes everything else on the
// page below the fold.
const LONG_DESCRIPTION_CHARS = 400;

function ProductDescription({ text }: { text?: string | null }) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  // A run of blank lines is almost always stray keystrokes in the textarea, and
  // pre-line renders every one of them as a hole in the copy.
  const body = text?.trim().replace(/\n{3,}/g, "\n\n");

  if (!body) {
    return <p className="text-sm text-ink-600">{t("product_no_description")}</p>;
  }

  const clampable = body.length > LONG_DESCRIPTION_CHARS;

  return (
    <section aria-labelledby="product-description-heading" className="flex flex-col gap-3">
      <h2
        id="product-description-heading"
        className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-600"
      >
        {t("product_description_heading")}
      </h2>
      <div className="relative">
        <p
          className={cn(
            "whitespace-pre-line text-sm leading-relaxed text-ink-600 md:text-[15px]",
            clampable && !expanded && "line-clamp-6",
          )}
        >
          {body}
        </p>
        {clampable && !expanded && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-surface to-transparent"
          />
        )}
      </div>
      {clampable && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="self-start text-sm font-semibold text-brand-600 hover:underline"
        >
          {expanded ? t("product_show_less") : t("product_show_more")}
        </button>
      )}
    </section>
  );
}

// The fixed purchase bar below md would cover the footer at full scroll, so the page keeps room under the footer while it is mounted.
function PurchaseBarSpace() {
  useEffect(() => {
    document.body.classList.add("has-purchase-bar");
    return () => document.body.classList.remove("has-purchase-bar");
  }, []);
  return null;
}

function DetailSkeleton() {
  return (
    <div className="mx-auto max-w-public px-6 pt-32 pb-20">
      <Skeleton className="mb-5 h-5 w-64" />
      <div className="grid grid-cols-1 gap-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-[minmax(0,280px)_minmax(0,1fr)] lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)]">
          <Skeleton className="mx-auto aspect-square w-full max-w-md rounded-2xl" />
          <div className="flex flex-col gap-3">
            <Skeleton className="h-6 w-24" />
            <Skeleton className="h-8 w-2/3" />
            <Skeleton className="h-9 w-44" />
            <Skeleton className="h-32 w-full rounded-2xl" />
          </div>
        </div>
      </div>
    </div>
  );
}
