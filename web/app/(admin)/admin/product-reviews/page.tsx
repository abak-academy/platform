"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { ExternalLink, MessageSquareText, Package, Star } from "lucide-react";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { ListToolbar, type ListToolbarValue } from "@/components/admin/ListToolbar";
import { Badge } from "@/components/ui/badge";
import { useAdminProducts } from "@/lib/hooks/admin-products";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { fileUrl } from "@/lib/api";
import { formatRupiah } from "@/lib/format";
import { useAdminProductReviews, useSetProductReviewStatus, type AdminProductReview } from "@/lib/hooks/admin-product-reviews";

const PAGE_SIZE = 20;
const TYPE_LABEL: Record<string, string> = { book: "Buku", course: "Kursus", exam: "Ujian", merchandise: "Merchandise", medal: "Medali" };
const PHYSICAL = ["book", "merchandise", "medal"];

function productInfo(r: AdminProductReview): { text: string; out: boolean } {
  const parts = [TYPE_LABEL[r.product_type] ?? r.product_type, formatRupiah(r.product_price)];
  const tracked = PHYSICAL.includes(r.product_type) || r.product_stock_limited;
  if (tracked) parts.push(r.product_stock === 0 ? "Stok habis" : `Stok ${r.product_stock}`);
  return { text: parts.join(" · "), out: tracked && r.product_stock === 0 };
}
const LONG_COMMENT = 180;

const FILTERS = [
  { key: "status", label: "Status", options: [{ value: "published", label: "Tampil" }, { value: "hidden", label: "Disembunyikan" }] },
];

const TYPE_OPTIONS = ["book", "merchandise", "medal", "course", "exam"];

function Stars({ rating }: { rating: number }) {
  return (
    <span role="img" aria-label={`Rating ${rating} dari 5`} className="inline-flex gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} aria-hidden className={n <= rating ? "size-3.5 fill-gold-600 text-gold-600" : "size-3.5 text-ink-600/40"} />
      ))}
    </span>
  );
}

function ReviewRow({ review, pending, onToggle }: { review: AdminProductReview; pending: boolean; onToggle: (r: AdminProductReview) => void }) {
  const [expanded, setExpanded] = useState(false);
  const published = review.status === "published";
  const long = review.comment.length > LONG_COMMENT;
  const info = productInfo(review);
  return (
    <article aria-label={`Ulasan ${review.product_name} oleh ${review.reviewer_name}`} className="md-card-outlined flex gap-3 p-4 text-[13px]">
      <span className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-brand-50 text-brand-600">
        {review.product_image_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={fileUrl(review.product_image_url)} alt="" className="size-full object-cover" />
        ) : (
          <Package className="size-5" aria-hidden />
        )}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-center gap-2">
          <a
            href={`/catalog/${review.product_id}#ulasan`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-w-0 flex-1 items-center gap-1 font-bold text-ink-900 hover:text-brand-600 hover:underline"
          >
            <span className="truncate">{review.product_name}</span>
            <ExternalLink className="size-3.5 shrink-0 text-ink-600" aria-hidden />
            <span className="sr-only">(buka halaman produk di tab baru)</span>
          </a>
          <Badge className="shrink-0" variant={published ? "mute" : "destructive"}>{published ? "Tampil" : "Disembunyikan"}</Badge>
          <Button size="sm" variant="outline" className="shrink-0" disabled={pending} onClick={() => onToggle(review)}>
            {published ? "Sembunyikan" : "Tampilkan"}
          </Button>
        </div>
        <p className={`text-[11px] leading-none ${info.out ? "text-danger" : "text-ink-600"}`}>{info.text}</p>
        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
          <Stars rating={review.rating} />
          <span className="font-semibold text-ink-900">{review.reviewer_name}</span>
          <span className="text-xs text-ink-600">{new Date(review.created_at).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" })}</span>
        </div>
        {review.comment && (
          <div>
            <p className={`whitespace-pre-line text-[15px] leading-relaxed text-ink-900 ${expanded ? "" : "line-clamp-3"}`}>{review.comment}</p>
            {long && (
              <button type="button" className="mt-1 text-brand-600 hover:underline" onClick={() => setExpanded((v) => !v)}>
                {expanded ? "Ringkas" : "Selengkapnya"}
              </button>
            )}
          </div>
        )}
      </div>
    </article>
  );
}

export default function AdminProductReviewsPage() {
  const [toolbar, setToolbar] = useState<ListToolbarValue>({ q: "", filters: {} });
  const [offset, setOffset] = useState(0);
  const q = toolbar.q.trim();
  const status = toolbar.filters.status;
  const type = toolbar.filters.type ?? "";
  const productId = toolbar.filters.product ?? "";
  const { data: allProducts } = useAdminProducts();
  const { data, isLoading, isError, error } = useAdminProductReviews({ status, q, product_type: type, product_id: productId, limit: PAGE_SIZE, offset });
  // The product list only appears once a type is chosen and is narrowed to it, which keeps the dropdown short.
  const filters = useMemo(() => {
    const base = [
      FILTERS[0],
      { key: "type", label: "Jenis produk", options: TYPE_OPTIONS.map((t) => ({ value: t, label: TYPE_LABEL[t] })) },
    ];
    if (!type) return base;
    const options = (allProducts ?? []).filter((p) => p.type === type).map((p) => ({ value: p.id, label: p.name }));
    return [...base, { key: "product", label: "Produk", options }];
  }, [type, allProducts]);
  const setStatus = useSetProductReviewStatus();
  const rows = data?.data ?? [];
  const total = data?.total ?? 0;

  async function toggle(r: AdminProductReview) {
    const next = r.status === "published" ? "hidden" : "published";
    try {
      await setStatus.mutateAsync({ id: r.id, status: next });
      toast.success(next === "hidden" ? "Ulasan disembunyikan" : "Ulasan ditampilkan");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal mengubah status ulasan");
    }
  }

  return (
    <div className="flex flex-col gap-5 fade-in">
      <AdminPageHeader
        title="Ulasan produk"
        description="Moderasi ulasan pembeli. Sembunyikan ulasan yang melanggar; ulasan tersembunyi tidak tampil di Toko dan tidak dihitung ke rating."
      />
      <ListToolbar
        variant="standalone"
        value={toolbar}
        onChange={(v) => {
          const filters = { ...v.filters };
          if (filters.type !== toolbar.filters.type) delete filters.product;
          setToolbar({ ...v, filters });
          setOffset(0);
        }}
        filters={filters}
        count={total}
        unit="ulasan"
        searchPlaceholder="Cari komentar, produk, atau pembeli"
      />
      {isLoading && (
        <div className="flex flex-col gap-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </div>
      )}

      {isError && (
        <div className="rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-destructive">
          Gagal memuat ulasan: {error instanceof Error ? error.message : "terjadi kesalahan"}
        </div>
      )}

      {!isLoading && !isError &&
        (rows.length === 0 ? (
          <EmptyState framed icon={MessageSquareText} title="Belum ada ulasan" text={q || status || type || productId ? "Ubah pencarian atau filter." : "Ulasan pembeli akan muncul di sini."} />
        ) : (
          <>
            <div className="grid items-start gap-3 lg:grid-cols-2">
              {[rows.slice(0, Math.ceil(rows.length / 2)), rows.slice(Math.ceil(rows.length / 2))].map((col, i) => (
                <div key={i} className="flex min-w-0 flex-col gap-3">
                  {col.map((r) => (
                    <ReviewRow key={r.id} review={r} pending={setStatus.isPending} onToggle={toggle} />
                  ))}
                </div>
              ))}
            </div>
            <div className="flex items-center justify-between text-[13px] text-ink-600">
              <span>
                {offset + 1}–{offset + rows.length} dari {total}
              </span>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}>
                  Sebelumnya
                </Button>
                <Button size="sm" variant="outline" disabled={offset + rows.length >= total} onClick={() => setOffset(offset + PAGE_SIZE)}>
                  Berikutnya
                </Button>
              </div>
            </div>
          </>
        ))}
    </div>
  );
}
