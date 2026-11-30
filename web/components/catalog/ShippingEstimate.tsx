"use client";

import { useEffect, useState } from "react";
import { ChevronDown, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useShippingQuote } from "@/lib/hooks/shipping";
import { useTranslation } from "@/lib/i18n";
import { formatRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";

function ShipRoute({ postal, moving }: { postal: string; moving: boolean }) {
  const { t } = useTranslation();
  return (
    <div aria-hidden className="mt-3 flex items-center gap-2 text-[11px] text-ink-600">
      <span className="flex w-14 flex-col items-center gap-1 text-center leading-tight">
        <span className="size-2.5 rounded-full bg-brand-600" />
        {t("product_ship_from")}
      </span>
      <span className="relative h-6 flex-1">
        <span className="absolute inset-x-0 top-1/2 border-t-2 border-dashed border-line" />
        <span className={cn("absolute top-1/2 -translate-y-1/2 text-brand-600", moving ? "ship-drive" : "right-0")}>
          <Truck className="size-5" />
        </span>
      </span>
      <span className="flex w-14 flex-col items-center gap-1 text-center leading-tight">
        <span className={cn("size-2.5 rounded-full bg-ember-600", moving && "ship-ping")} />
        {postal}
      </span>
    </div>
  );
}

export function ShippingEstimate({ weightGrams, qty }: { weightGrams?: number; qty: number }) {
  const { t } = useTranslation();
  const quote = useShippingQuote();
  const [postal, setPostal] = useState("");
  const totalGrams = (weightGrams ?? 0) * qty;
  const { reset } = quote;
  // Rates priced for the old weight must not outlive a change of quantity.
  useEffect(() => reset(), [totalGrams, reset]);
  const valid = /^\d{5}$/.test(postal);
  const rates = quote.data ? [...quote.data].sort((a, b) => a.price - b.price) : undefined;
  const fastest = rates?.reduce<number>((m, r) => (r.estimated_days > 0 && (m === 0 || r.estimated_days < m) ? r.estimated_days : m), 0) ?? 0;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" className="inline-flex items-center gap-2 text-left font-medium text-ink-900 hover:text-brand-600">
          <Truck className="size-4 text-ink-600" aria-hidden />
          {t("product_delivery_physical")}
          <span className="inline-flex items-center gap-0.5 font-semibold text-brand-600">
            {t("product_ship_check")}
            <ChevronDown className="size-3.5" aria-hidden />
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 p-4 text-[13px]">
        <p className="font-[family-name:var(--font-display)] text-sm font-bold text-ink-900">{t("product_ship_title")}</p>
        {totalGrams > 0 ? (
          <form
            className="mt-3 flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (valid) quote.mutate({ destination_postal_code: postal, weight_grams: totalGrams });
            }}
          >
            <label className="flex flex-col gap-1.5 text-ink-600" htmlFor="ship-postal">
              {t("product_ship_postal_label")}
              <span className="flex gap-2">
                <input
                  id="ship-postal"
                  inputMode="numeric"
                  autoComplete="postal-code"
                  maxLength={5}
                  value={postal}
                  onChange={(e) => setPostal(e.target.value.replace(/\D/g, "").slice(0, 5))}
                  placeholder="12345"
                  className="h-9 min-w-0 flex-1 rounded-lg border border-line bg-surface px-3 text-ink-900 outline-none focus:border-brand-600"
                />
                <Button type="submit" size="sm" disabled={!valid || quote.isPending}>
                  {t("product_ship_go")}
                </Button>
              </span>
            </label>
            <p className="text-xs text-ink-600">{t("product_ship_weight").replace("{g}", String(totalGrams))}</p>
          </form>
        ) : (
          <p className="mt-2 text-ink-600">{t("product_ship_no_weight")}</p>
        )}

        {quote.isPending && (
          <>
            <ShipRoute postal={postal} moving />
            <p role="status" className="mt-1 text-center text-xs text-ink-600">{t("product_ship_checking")}</p>
          </>
        )}
        {rates && rates.length > 0 && !quote.isPending && (
          <>
            <ShipRoute postal={postal} moving={false} />
            {fastest > 0 && <p className="ship-rise mt-1 text-center text-xs font-semibold text-ink-900">{t("product_ship_fastest").replace("{n}", String(fastest))}</p>}
          </>
        )}
        {quote.isError && <p role="alert" className="mt-3 text-ink-700">{t("product_ship_unavailable")}</p>}
        {rates && rates.length === 0 && <p className="mt-3 text-ink-700">{t("product_ship_empty")}</p>}
        {rates && rates.length > 0 && (
          <ul className="mt-3 divide-y divide-line rounded-lg border border-line">
            {rates.map((r, i) => (
              <li key={`${r.courier}-${r.service}`} style={{ animationDelay: `${i * 70}ms` }} className="ship-rise flex items-center justify-between gap-3 px-3 py-2">
                <span className="min-w-0">
                  <span className="block truncate font-medium text-ink-900">
                    {r.courier} {r.service}
                  </span>
                  {r.estimated_days > 0 && <span className="text-xs text-ink-600">{t("product_ship_days").replace("{n}", String(r.estimated_days))}</span>}
                </span>
                <span className="shrink-0 font-bold tabular-nums text-ember-600">{formatRupiah(r.price)}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-xs text-ink-600">{t("product_ship_final_note")}</p>
      </PopoverContent>
    </Popover>
  );
}
