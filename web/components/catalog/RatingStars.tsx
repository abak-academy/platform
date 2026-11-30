"use client";

import { useState } from "react";
import { Star } from "lucide-react";
import { formatRating } from "@/lib/format";
import { useTranslation } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const STARS = [1, 2, 3, 4, 5];

export function RatingStars({ value, size = 14, className }: { value: number; size?: number; className?: string }) {
  const { t } = useTranslation();
  const clamped = Math.min(5, Math.max(0, value));
  return (
    <span role="img" aria-label={t("review_rating_aria").replace("{value}", formatRating(clamped))} className={cn("inline-flex gap-0.5", className)}>
      {STARS.map((n) => {
        const fill = Math.round(Math.min(1, Math.max(0, clamped - (n - 1))) * 100);
        return (
          <span key={n} aria-hidden className="relative inline-block" style={{ width: size, height: size }}>
            <Star width={size} height={size} className="absolute inset-0 text-ink-600/40" />
            <span data-testid="star-fill" className="absolute inset-y-0 left-0 overflow-hidden" style={{ width: `${fill}%` }}>
              <Star width={size} height={size} className="fill-gold-600 text-gold-600" />
            </span>
          </span>
        );
      })}
    </span>
  );
}

export function StarPicker({ value, onChange, label }: { value: number; onChange: (n: number) => void; label: string }) {
  const { t } = useTranslation();
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex gap-1" onMouseLeave={() => setHover(0)}>
      {STARS.map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={t("review_star_n").replace("{n}", String(n))}
          tabIndex={value === n || (value === 0 && n === 1) ? 0 : -1}
          onClick={() => onChange(n)}
          onMouseEnter={() => setHover(n)}
          onKeyDown={(e) => {
            const step = e.key === "ArrowRight" || e.key === "ArrowUp" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowDown" ? -1 : 0;
            if (!step) return;
            e.preventDefault();
            const next = Math.min(5, Math.max(1, n + step));
            onChange(next);
            (e.currentTarget.parentElement?.children[next - 1] as HTMLElement | undefined)?.focus();
          }}
          className="rounded p-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <Star className={cn("size-6", n <= shown ? "fill-gold-600 text-gold-600" : "text-ink-600/40")} aria-hidden />
        </button>
      ))}
    </div>
  );
}
