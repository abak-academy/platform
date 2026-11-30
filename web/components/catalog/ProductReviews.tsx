"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ApiError } from "@/lib/api";
import { formatRating } from "@/lib/format";
import { useTranslation } from "@/lib/i18n";
import { useMyReview, useProductReviews, useSaveMyReview } from "@/lib/hooks/product-reviews";
import { useAuthStore } from "@/stores/auth";
import type { MyProductReview } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { RatingStars, StarPicker } from "./RatingStars";

const COMMENT_MAX = 1000;
const PAGE_SIZE = 20;

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });

export function ProductReviews({ productId }: { productId: string }) {
  const { t } = useTranslation();
  const token = useAuthStore((s) => s.token);
  const list = useProductReviews(productId, PAGE_SIZE);
  const mine = useMyReview(productId, !!token).data;
  const summary = list.data?.pages[0]?.summary;
  const reviews = list.data?.pages.flatMap((p) => p.reviews ?? []) ?? [];

  return (
    <section id="ulasan" aria-labelledby="product-reviews-heading" className="flex scroll-mt-28 flex-col gap-4 rounded-2xl border border-line bg-surface p-5">
      <h2 id="product-reviews-heading" className="font-[family-name:var(--font-display)] text-base font-bold text-ink-900">
        {t("review_heading")}
      </h2>

      {summary && summary.count > 0 && (
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-8">
          <div className="flex flex-col items-start gap-1">
            <b className="font-[family-name:var(--font-display)] text-4xl font-extrabold leading-none text-ink-900">{formatRating(summary.avg)}</b>
            <RatingStars value={summary.avg} size={16} />
            <span className="text-[13px] text-ink-600">{t("review_count").replace("{n}", String(summary.count))}</span>
          </div>
          <ul className="flex min-w-0 flex-1 flex-col gap-1.5">
            {[5, 4, 3, 2, 1].map((star) => {
              const n = summary.distribution[star - 1] ?? 0;
              return (
                <li key={star} className="flex items-center gap-2 text-[12px] text-ink-600">
                  <span className="w-14 shrink-0">{t("review_star_n").replace("{n}", String(star))}</span>
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-surface-sunken">
                    <span className="block h-full rounded-full bg-gold-600" style={{ width: `${(n / summary.count) * 100}%` }} />
                  </span>
                  <span className="w-8 shrink-0 text-right tabular-nums">{n}</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <ReviewComposer productId={productId} signedIn={!!token} mine={mine} />

      {list.isSuccess && reviews.length === 0 ? (
        <p className="text-sm text-ink-600">{t("review_empty")}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-line">
          {reviews.map((r) => (
            <li key={r.id} className="flex flex-col gap-1 py-3 first:pt-0">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="text-[13px] font-semibold text-ink-900">{r.reviewer}</span>
                <RatingStars value={r.rating} size={13} />
                <time dateTime={r.created_at} className="text-[12px] text-ink-600">{formatDate(r.created_at)}</time>
              </div>
              {r.comment && <p className="whitespace-pre-line break-words text-[13px] leading-relaxed text-ink-900">{r.comment}</p>}
            </li>
          ))}
        </ul>
      )}

      {list.hasNextPage && (
        <Button variant="outline" className="self-start text-[13px]" disabled={list.isFetchingNextPage} onClick={() => list.fetchNextPage()}>
          {t("review_load_more")}
        </Button>
      )}
    </section>
  );
}

function ReviewComposer({ productId, signedIn, mine }: { productId: string; signedIn: boolean; mine?: MyProductReview }) {
  const { t } = useTranslation();
  if (!signedIn) {
    return (
      <Link href={`/login?next=${encodeURIComponent(`/catalog/${productId}`)}`} className="self-start text-[13px] font-semibold text-brand-600 hover:underline">
        {t("review_login")}
      </Link>
    );
  }
  if (!mine) return null;
  if (!mine.can_review) return <p className="text-[13px] text-ink-600">{t("review_buyers_only")}</p>;
  return (
    <>
      {mine.review?.status === "hidden" && <p className="rounded-xl border border-warn/30 bg-warn-bg p-3 text-[13px] text-ink-900">{t("review_hidden_note")}</p>}
      <ReviewForm key={mine.review?.updated_at ?? "new"} productId={productId} initial={mine.review} />
    </>
  );
}

function ReviewForm({ productId, initial }: { productId: string; initial: MyProductReview["review"] }) {
  const { t } = useTranslation();
  const save = useSaveMyReview(productId);
  const [rating, setRating] = useState(initial?.rating ?? 0);
  const [comment, setComment] = useState(initial?.comment ?? "");
  const [error, setError] = useState("");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (rating < 1) {
      setError(t("review_pick_rating"));
      return;
    }
    setError("");
    save.mutate(
      { rating, comment: comment.trim() },
      {
        onSuccess: () => toast.success(t("review_saved")),
        onError: (err) =>
          setError(
            err instanceof ApiError
              ? err.code === "review_not_purchased"
                ? t("review_buyers_only")
                : err.message
              : t("review_save_failed"),
          ),
      },
    );
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-3 rounded-xl border border-line p-3.5">
      <div className="flex flex-col gap-1.5">
        <span className="text-[13px] font-medium text-ink-900">{t("review_form_rating")}</span>
        <StarPicker value={rating} onChange={setRating} label={t("review_form_rating")} />
      </div>
      <label className="flex flex-col gap-1.5 text-[13px] font-medium text-ink-900">
        {t("review_form_comment")}
        <textarea
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          maxLength={COMMENT_MAX}
          rows={4}
          placeholder={t("review_form_placeholder")}
          className="w-full rounded-md border-[1.5px] border-line bg-surface px-3 py-2 text-[13px] font-normal text-ink-900 outline-none placeholder:text-ink-600 hover:border-line-strong focus-visible:border-brand-600 focus-visible:ring-4 focus-visible:ring-brand-50"
        />
      </label>
      <span className="-mt-2 self-end text-[12px] font-normal tabular-nums text-ink-600">{comment.length}/{COMMENT_MAX}</span>
      {error && <p role="alert" className="text-[13px] text-danger">{error}</p>}
      <Button type="submit" className="self-start text-[13px]" disabled={save.isPending}>
        {initial ? t("review_update") : t("review_submit")}
      </Button>
    </form>
  );
}
