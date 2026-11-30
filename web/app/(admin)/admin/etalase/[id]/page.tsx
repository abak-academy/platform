"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, Package, Plus, Search, X } from "lucide-react";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { fileUrl } from "@/lib/api";
import {
  groupingErrorParts,
  useAdminProductGrouping,
  useDeleteProductGrouping,
  useSetGroupingProducts,
  useUpdateProductGrouping,
} from "@/lib/hooks/admin-product-groupings";
import { useAdminProducts } from "@/lib/hooks/admin-products";
import { formatRupiah } from "@/lib/format";
import type { Product } from "@/lib/types";

const TYPE_LABEL: Record<string, string> = { book: "Buku", course: "Kursus", exam: "Ujian", merchandise: "Merchandise", medal: "Medali" };

function Thumb({ product }: { product?: Product }) {
  const src = product?.image_url ? fileUrl(product.image_url) : "";
  return (
    <span className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-brand-50 text-brand-600">
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" className="size-full object-contain p-1" />
      ) : (
        <Package className="size-5" aria-hidden />
      )}
    </span>
  );
}

export default function EtalaseDetailPage() {
  const router = useRouter();
  const params = useParams();
  const id = typeof params.id === "string" ? params.id : "";

  const { data: grouping, isLoading, isError, error } = useAdminProductGrouping(id);
  const { data: allProducts } = useAdminProducts();
  const update = useUpdateProductGrouping();
  const setMembers = useSetGroupingProducts();
  const remove = useDeleteProductGrouping();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [published, setPublished] = useState(false);
  const [memberIds, setMemberIds] = useState<string[]>([]);
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (!grouping) return;
    setName(grouping.name);
    setDescription(grouping.description ?? "");
    setPublished(grouping.status === "published");
    setMemberIds(grouping.products.map((p) => p.id));
  }, [grouping]);

  const byId = useMemo(() => {
    const map = new Map<string, Product>();
    for (const p of allProducts ?? []) map.set(p.id, p);
    for (const p of grouping?.products ?? []) map.set(p.id, p);
    return map;
  }, [allProducts, grouping]);

  const candidates = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (allProducts ?? []).filter((p) => !memberIds.includes(p.id) && p.type !== "exam" && (q === "" || p.name.toLowerCase().includes(q))).slice(0, 30);
  }, [allProducts, memberIds, search]);

  const saving = update.isPending || setMembers.isPending;
  const dirty =
    grouping !== undefined &&
    (name !== grouping.name ||
      description !== (grouping.description ?? "") ||
      published !== (grouping.status === "published") ||
      memberIds.join() !== grouping.products.map((p) => p.id).join());

  function move(i: number, delta: number) {
    const next = [...memberIds];
    [next[i], next[i + delta]] = [next[i + delta], next[i]];
    setMemberIds(next);
  }

  async function handleSave() {
    try {
      await update.mutateAsync({ id, input: { name: name.trim(), description: description.trim(), status: published ? "published" : "draft" } });
      await setMembers.mutateAsync({ id, productIds: memberIds });
      toast.success("Tersimpan");
    } catch (e) {
      toast.error(groupingErrorParts(e).message);
    }
  }

  async function handleDelete() {
    if (!confirm("Hapus etalase ini? Hanya bisa jika tidak ada produk di dalamnya.")) return;
    try {
      await remove.mutateAsync(id);
      router.push("/admin/etalase");
    } catch (e) {
      toast.error(groupingErrorParts(e).message);
    }
  }

  return (
    <div className="flex flex-col gap-5 fade-in">
      {isLoading && <Skeleton className="h-16 w-full" />}
      {isError && (
        <div className="rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-destructive">
          Gagal memuat etalase: {groupingErrorParts(error).message}
        </div>
      )}

      {grouping && grouping.kind !== "etalase" && (
        <div className="rounded-lg border border-line bg-surface p-4 text-sm text-ink-700">
          Ini event, bukan etalase. Kelola di <Link href={`/admin/product-groupings/${grouping.id}`} className="font-medium text-brand-600 underline">halaman Event</Link>.
        </div>
      )}

      {grouping && grouping.kind === "etalase" && (
        <>
          <AdminPageHeader
            back={{ href: "/admin/etalase", label: "Etalase" }}
            title={grouping.name}
            description={`${memberIds.length} produk · ${published ? "tampil di Toko" : "draft, belum tampil di Toko"}`}
            actions={
              <Button onClick={handleSave} disabled={saving || !dirty || !name.trim()}>
                {saving ? "Menyimpan..." : "Simpan"}
              </Button>
            }
          />

          <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
            <div className="min-w-0 space-y-4">
              <section className="md-card-outlined space-y-3 p-6" aria-label="Produk di etalase">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="type-h2">Produk di etalase</h2>
                  <Badge variant="mute">{memberIds.length}</Badge>
                </div>
                {memberIds.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-line px-4 py-8 text-center text-sm text-ink-600">
                    Belum ada produk. Tambahkan dari daftar di bawah.
                  </p>
                ) : (
                  <ul className="divide-y divide-line rounded-lg border border-line">
                    {memberIds.map((pid, i) => {
                      const p = byId.get(pid);
                      return (
                        <li key={pid} className="flex items-center gap-3 px-3 py-2.5">
                          <Thumb product={p} />
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-medium text-ink-900">{p?.name ?? pid}</p>
                            <p className="text-xs text-ink-600">
                              {p ? `${TYPE_LABEL[p.type] ?? p.type} · ${formatRupiah(p.price)}` : ""}
                            </p>
                          </div>
                          <div className="flex items-center gap-1">
                            <Button type="button" size="icon" variant="ghost" className="size-7" aria-label="Naikkan urutan" disabled={i === 0} onClick={() => move(i, -1)}>
                              <ArrowUp className="size-4" aria-hidden />
                            </Button>
                            <Button type="button" size="icon" variant="ghost" className="size-7" aria-label="Turunkan urutan" disabled={i === memberIds.length - 1} onClick={() => move(i, 1)}>
                              <ArrowDown className="size-4" aria-hidden />
                            </Button>
                            <Button type="button" size="icon" variant="ghost" className="size-7" aria-label="Keluarkan dari etalase" onClick={() => setMemberIds(memberIds.filter((x) => x !== pid))}>
                              <X className="size-4" aria-hidden />
                            </Button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>

              <section className="md-card-outlined space-y-3 p-6" aria-label="Tambah produk">
                <h2 className="type-h2">Tambah produk</h2>
                <label className="flex h-[var(--spacing-control-md)] items-center gap-2 rounded-full border-[1.5px] border-line bg-surface px-3.5 focus-within:border-brand-600">
                  <Search className="size-4 shrink-0 text-ink-600" aria-hidden />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Cari medali, merchandise, buku..."
                    aria-label="Cari produk"
                    className="min-w-0 flex-1 bg-transparent text-sm text-ink-900 outline-none placeholder:text-ink-600"
                  />
                </label>
                <ul className="max-h-72 divide-y divide-line overflow-auto rounded-lg border border-line">
                  {candidates.length === 0 && <li className="px-4 py-6 text-center text-sm text-ink-600">Tidak ada produk yang cocok.</li>}
                  {candidates.map((p) => (
                    <li key={p.id} className="flex items-center gap-3 px-3 py-2">
                      <Thumb product={p} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium text-ink-900">{p.name}</p>
                        <p className="text-xs text-ink-600">
                          {TYPE_LABEL[p.type] ?? p.type} · {formatRupiah(p.price)}
                          {p.grouping_id && " · akan dipindah dari grup lain"}
                        </p>
                      </div>
                      <Button type="button" size="sm" variant="outline" onClick={() => setMemberIds([...memberIds, p.id])}>
                        <Plus className="size-3.5" aria-hidden />
                        Tambah
                      </Button>
                    </li>
                  ))}
                </ul>
                <p className="text-xs text-ink-600">Satu produk hanya bisa di satu grup (event atau etalase). Produk ujian dikelola di halaman Event.</p>
              </section>
            </div>

            <aside className="space-y-4 lg:sticky lg:top-4">
              <section className="md-card-outlined space-y-4 p-6" aria-label="Identitas">
                <h2 className="type-h2">Identitas</h2>
                <div className="grid gap-2">
                  <Label htmlFor="etalase-name">Nama</Label>
                  <Input id="etalase-name" value={name} onChange={(e) => setName(e.target.value)} />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="etalase-description">Deskripsi</Label>
                  <Input id="etalase-description" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Tampil di bawah judul rak di Toko" />
                </div>
                <div className="flex items-center justify-between gap-3 rounded-lg bg-surface-sunken px-3 py-2.5">
                  <div>
                    <p className="text-sm font-medium text-ink-900">Tampil di Toko</p>
                    <p className="text-xs text-ink-600">Rak muncul di /catalog</p>
                  </div>
                  <Switch checked={published} onCheckedChange={setPublished} aria-label="Tampil di Toko" />
                </div>
              </section>

              <section className="md-card-outlined space-y-3 p-6" aria-label="Hapus etalase">
                <h2 className="type-h2">Hapus etalase</h2>
                <p className="text-sm text-ink-600">Hanya bisa jika etalase kosong. Keluarkan semua produk dan simpan dulu.</p>
                <Button type="button" variant="outline" onClick={handleDelete} disabled={remove.isPending}>
                  Hapus etalase
                </Button>
              </section>
            </aside>
          </div>
        </>
      )}
    </div>
  );
}
