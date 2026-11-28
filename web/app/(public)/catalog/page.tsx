"use client";

import { Suspense, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslation } from "@/lib/i18n";
import { type CatalogCategory } from "@/components/catalog/CategoryRail";
import { CatalogBrowser, CatalogSkeleton, CATEGORIES } from "@/components/catalog/CatalogBrowser";
import { Skeleton } from "@/components/ui/skeleton";

const wrap = "mx-auto w-full max-w-public px-6";

function CatalogContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [category, setCategory] = useState<CatalogCategory>(() => {
    const q = searchParams.get("type") as CatalogCategory;
    return CATEGORIES.includes(q) ? q : "all";
  });

  function changeCategory(value: CatalogCategory) {
    setCategory(value);
    const params = new URLSearchParams(searchParams.toString());
    if (value === "all") params.delete("type");
    else params.set("type", value);
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  return <CatalogBrowser category={category} onCategoryChange={changeCategory} />;
}

function CatalogFallback() {
  return (
    <>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <Skeleton className="h-11 w-full max-w-[560px] rounded-[var(--radius-pill)]" />
        <Skeleton className="h-[42px] w-[280px] max-w-full rounded-[var(--radius-pill)]" />
      </div>
      <div className="min-h-[32rem]">
        <CatalogSkeleton />
      </div>
    </>
  );
}

function CatalogHero() {
  const { t } = useTranslation();
  return (
    <section className="relative overflow-hidden pt-32 pb-12">
      <div
        aria-hidden
        className="page-hero-fade absolute inset-0 -z-10 bg-brand-50"
      />
      <div className={wrap}>
        <span className="type-overline text-ember-700">{t("shop_eyebrow")}</span>
        <h1 className="type-display-xl mt-2 text-ink-900">{t("shop_title")}</h1>
        <p className="mt-3 max-w-2xl type-body text-ink-700">
          {t("shop_tagline")}
        </p>
      </div>
    </section>
  );
}

export default function CatalogPage() {
  return (
    <div>
      <CatalogHero />
      <section data-reveal className={`${wrap} pt-12 pb-20`}>
        <Suspense fallback={<CatalogFallback />}>
          <CatalogContent />
        </Suspense>
      </section>
    </div>
  );
}
