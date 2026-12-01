"use client";

import { useTranslation } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const ALL = "all";

export function FilterRow({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
}) {
  const { t } = useTranslation();
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-2">
      <span className="type-label-sm w-16 text-ink-600">{label}</span>
      {[{ value: ALL, label: t("event_page_filter_all") }, ...options].map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "h-8 rounded-full border-[1.5px] px-3 type-label-sm transition-colors",
            value === o.value ? "border-brand-600 bg-brand-50 text-brand-ink" : "border-line bg-surface hover:border-ink-300",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
