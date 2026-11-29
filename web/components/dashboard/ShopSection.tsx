"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CatalogBrowser } from "@/components/catalog/CatalogBrowser";
import type { CatalogCategory } from "@/components/catalog/CategoryRail";
import { useTranslation } from "@/lib/i18n";
import { useProducts } from "@/lib/hooks/products";
import { shopVisible } from "@/lib/student-home";
import type { Product } from "@/lib/types";

export function ShopSection({ enrolledCourseIds }: { enrolledCourseIds: string[] }) {
  const { t } = useTranslation();
  const [category, setCategory] = useState<CatalogCategory>("all");
  const key = enrolledCourseIds.join(",");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const visible = useCallback((p: Product) => shopVisible(p, enrolledCourseIds), [key]);

  const { data, isLoading, isError } = useProducts();
  if (!isLoading && !isError && !data?.some((p) => p.type !== "exam" && visible(p))) return null;

  return (
    <section className="flex flex-col">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0 flex-1 max-narrow:basis-full">
          <span className="type-overline text-ember-700">{t("shop_eyebrow")}</span>
          <h2 className="mt-2 type-display-xl text-ink-900">{t("shop_title")}</h2>
          <p className="mt-3 max-w-2xl type-body text-ink-700">{t("shop_tagline")}</p>
        </div>
        <Button asChild variant="ghost" size="sm" className="px-[13px]">
          <Link href="/catalog">
            {t("stu_home_shop_link")}
            <ArrowRight />
          </Link>
        </Button>
      </div>
      <CatalogBrowser category={category} onCategoryChange={setCategory} visible={visible} embedded />
    </section>
  );
}
