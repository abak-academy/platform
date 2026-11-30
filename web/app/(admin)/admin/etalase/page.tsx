"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, Package, Pencil, Plus, Store } from "lucide-react";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { ListToolbar, type ListToolbarValue } from "@/components/admin/ListToolbar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { fileUrl } from "@/lib/api";
import {
  groupingErrorParts,
  useAdminEtalase,
  useCreateProductGrouping,
  useReorderEtalase,
  useUpdateProductGrouping,
} from "@/lib/hooks/admin-product-groupings";
import type { AdminEtalase } from "@/lib/types";

const SORTS = [
  { value: "order", label: "Urutan di Toko" },
  { value: "name", label: "Nama A–Z" },
  { value: "products", label: "Produk terbanyak" },
];

const FILTERS = [
  { key: "status", label: "Status", options: [{ value: "published", label: "Tampil di Toko" }, { value: "draft", label: "Draft" }] },
];

function Covers({ covers }: { covers: string[] }) {
  if (covers.length === 0) return <Package className="size-12 text-brand-600/60" strokeWidth={1.5} aria-hidden />;
  return (
    <div className="flex items-center justify-center -space-x-5">
      {covers.map((c, i) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={c}
          src={fileUrl(c)}
          alt=""
          className="size-[84px] rounded-xl border-2 border-white bg-white object-contain shadow-[var(--sh-sm)]"
          style={{ transform: `rotate(${(i - (covers.length - 1) / 2) * 5}deg)`, zIndex: covers.length - i }}
        />
      ))}
    </div>
  );
}

function EtalaseCard({
  item,
  index,
  total,
  canReorder,
  onMove,
  onTogglePublished,
  pending,
}: {
  item: AdminEtalase;
  index: number;
  total: number;
  canReorder: boolean;
  onMove: (index: number, delta: number) => void;
  onTogglePublished: (item: AdminEtalase) => void;
  pending: boolean;
}) {
  const published = item.status === "published";
  return (
    <article aria-label={item.name} className="md-card-outlined md-card-flush flex flex-col">
      <div className="relative flex h-[132px] items-center justify-center bg-brand-50">
        <Badge variant="mute" className="absolute top-3 left-3 !bg-white/85 !text-ink-900 backdrop-blur-[8px]">
          {published ? "Tampil di Toko" : "Draft"}
        </Badge>
        {canReorder && (
          <div className="absolute top-2 right-2 flex items-center rounded-full bg-white/70 backdrop-blur">
            <Button type="button" size="icon" variant="ghost" className="size-7" aria-label="Naikkan urutan" disabled={index === 0} onClick={() => onMove(index, -1)}>
              <ArrowUp className="size-4" aria-hidden />
            </Button>
            <Button type="button" size="icon" variant="ghost" className="size-7" aria-label="Turunkan urutan" disabled={index === total - 1} onClick={() => onMove(index, 1)}>
              <ArrowDown className="size-4" aria-hidden />
            </Button>
          </div>
        )}
        <Covers covers={item.covers ?? []} />
      </div>
      <div className="flex flex-1 flex-col gap-2 px-[18px] pt-4 pb-[18px]">
        <p className="font-mono text-[11px] leading-[1.4] font-semibold tracking-[.12em] text-ink-600 uppercase">Etalase</p>
        <h3 className="truncate text-[19px] leading-[1.35] font-bold tracking-[-0.02em] text-ink-900">{item.name}</h3>
        <p className="line-clamp-2 min-h-[2.8em] flex-1 text-[13px] leading-[1.55] text-ink-600">{item.description || "Belum ada deskripsi."}</p>
        <div className="flex gap-x-3.5 border-t border-dashed border-line py-2 text-[12.5px] text-ink-600 tabular-nums">
          <span>
            <b className="font-[family-name:var(--font-display)] text-ink-900">{item.product_count}</b> produk
          </span>
        </div>
        <div className="flex items-center justify-between gap-3">
          <Button size="sm" variant="outline" asChild>
            <Link href={`/admin/etalase/${item.id}`}>
              <Pencil className="size-3.5" aria-hidden />
              Kelola
            </Link>
          </Button>
          <Switch size="sm" checked={published} disabled={pending} aria-label={`Tampilkan ${item.name} di Toko`} onCheckedChange={() => onTogglePublished(item)} />
        </div>
      </div>
    </article>
  );
}

export default function EtalaseListPage() {
  const router = useRouter();
  const { data, isLoading, isError, error } = useAdminEtalase();
  const create = useCreateProductGrouping();
  const update = useUpdateProductGrouping();
  const reorder = useReorderEtalase();
  const [toolbar, setToolbar] = useState<ListToolbarValue>({ q: "", filters: {}, sort: "order" });
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  const sort = toolbar.sort ?? "order";
  const filtering = toolbar.q.trim() !== "" || Object.keys(toolbar.filters).length > 0;
  const canReorder = sort === "order" && !filtering;

  const rows = useMemo(() => {
    const q = toolbar.q.trim().toLowerCase();
    const list = [...(data ?? [])]
      .sort((a, b) => a.display_order - b.display_order)
      .filter((g) => (!toolbar.filters.status || g.status === toolbar.filters.status) && (q === "" || g.name.toLowerCase().includes(q)));
    if (sort === "name") return list.sort((a, b) => a.name.localeCompare(b.name));
    if (sort === "products") return list.sort((a, b) => b.product_count - a.product_count);
    return list;
  }, [data, toolbar.q, toolbar.filters, sort]);

  function move(index: number, delta: number) {
    const target = index + delta;
    if (target < 0 || target >= rows.length) return;
    const ids = rows.map((g) => g.id);
    [ids[index], ids[target]] = [ids[target], ids[index]];
    reorder.mutate(ids, { onError: (e) => toast.error(groupingErrorParts(e).message) });
  }

  async function togglePublished(item: AdminEtalase) {
    try {
      await update.mutateAsync({ id: item.id, input: { status: item.status === "published" ? "draft" : "published" } });
    } catch (e) {
      toast.error(groupingErrorParts(e).message);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    try {
      const created = await create.mutateAsync({ name: name.trim(), kind: "etalase", ...(description.trim() ? { description: description.trim() } : {}) });
      setOpen(false);
      setName("");
      setDescription("");
      router.push(`/admin/etalase/${created.id}`);
    } catch (err) {
      toast.error(groupingErrorParts(err).message);
    }
  }

  return (
    <div className="flex flex-col gap-5 fade-in">
      <AdminPageHeader
        title="Etalase"
        description="Rak produk di Toko, mis. medali atau merchandise. Bukan event: tanpa jadwal, edisi, atau landing."
        actions={
          <Button variant="dark" onClick={() => setOpen(true)}>
            <Plus aria-hidden />
            Tambah etalase
          </Button>
        }
      />

      {isLoading && (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(260px,100%),1fr))] gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-60 w-full" />
          ))}
        </div>
      )}

      {isError && (
        <div className="rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-destructive">
          Gagal memuat etalase: {groupingErrorParts(error).message}
        </div>
      )}

      {!isLoading && !isError && (
        <>
          <ListToolbar variant="standalone" value={toolbar} onChange={setToolbar} filters={FILTERS} sorts={SORTS} count={rows.length} unit="etalase" searchPlaceholder="Cari nama etalase" />
          {rows.length === 0 ? (
            <EmptyState framed icon={Store} title="Belum ada etalase" text={filtering ? "Ubah pencarian atau filter." : "Buat etalase pertama untuk mengelompokkan produk di Toko."} />
          ) : (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(min(260px,100%),1fr))] gap-4">
              {rows.map((g, i) => (
                <EtalaseCard key={g.id} item={g} index={i} total={rows.length} canReorder={canReorder} onMove={move} onTogglePublished={togglePublished} pending={update.isPending} />
              ))}
            </div>
          )}
        </>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-[480px]">
          <form onSubmit={handleCreate}>
            <DialogHeader>
              <DialogTitle>Tambah etalase</DialogTitle>
              <DialogDescription>Etalase baru dibuat sebagai draft. Produknya dipilih di halaman etalase.</DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label htmlFor="etalase-new-name">Nama etalase</Label>
                <Input id="etalase-new-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="contoh: Medali IKLC" disabled={create.isPending} />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="etalase-new-desc">Deskripsi (opsional)</Label>
                <Input id="etalase-new-desc" value={description} onChange={(e) => setDescription(e.target.value)} disabled={create.isPending} />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={create.isPending}>
                Batal
              </Button>
              <Button type="submit" disabled={create.isPending || !name.trim()}>
                Buat etalase
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
