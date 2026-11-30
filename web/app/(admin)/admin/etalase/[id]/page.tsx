"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, X } from "lucide-react";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useAdminProductGrouping,
  useDeleteProductGrouping,
  useSetGroupingProducts,
  useUpdateProductGrouping,
} from "@/lib/hooks/admin-product-groupings";
import { useAdminProducts } from "@/lib/hooks/admin-products";
import { formatRupiah } from "@/lib/format";
import type { Product, ProductGroupingStatus } from "@/lib/types";

const FIELD = "h-9 rounded-md border bg-background px-3 text-sm";

export default function EtalaseDetailPage() {
  const router = useRouter();
  const params = useParams();
  const id = typeof params.id === "string" ? params.id : "";

  const { data: grouping, isLoading, isError } = useAdminProductGrouping(id);
  const { data: allProducts } = useAdminProducts();
  const update = useUpdateProductGrouping();
  const setMembers = useSetGroupingProducts();
  const remove = useDeleteProductGrouping();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<ProductGroupingStatus>("draft");
  const [memberIds, setMemberIds] = useState<string[]>([]);
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (!grouping) return;
    setName(grouping.name);
    setDescription(grouping.description ?? "");
    setStatus(grouping.status);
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
    return (allProducts ?? []).filter((p) => !memberIds.includes(p.id) && (q === "" || p.name.toLowerCase().includes(q))).slice(0, 20);
  }, [allProducts, memberIds, search]);

  function move(i: number, delta: number) {
    const next = [...memberIds];
    [next[i], next[i + delta]] = [next[i + delta], next[i]];
    setMemberIds(next);
  }

  async function handleSave() {
    try {
      await update.mutateAsync({ id, input: { name: name.trim(), description: description.trim(), status } });
      await setMembers.mutateAsync({ id, productIds: memberIds });
      toast.success("Tersimpan");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Terjadi kesalahan");
    }
  }

  async function handleDelete() {
    if (!confirm("Hapus etalase ini? Hanya bisa jika tidak ada produk di dalamnya.")) return;
    try {
      await remove.mutateAsync(id);
      router.push("/admin/etalase");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Terjadi kesalahan");
    }
  }

  return (
    <div className="flex flex-col gap-5 fade-in">
      {isLoading && <Skeleton className="h-16 w-full" />}
      {isError && <div className="rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-destructive">Gagal memuat etalase.</div>}
      {grouping && (
        <>
          <AdminPageHeader
            back={{ href: "/admin/etalase", label: "Etalase" }}
            title={grouping.name}
            actions={
              <div className="flex gap-2">
                <Button variant="outline" onClick={handleDelete} disabled={remove.isPending}>Hapus</Button>
                <Button onClick={handleSave} disabled={update.isPending || setMembers.isPending || !name.trim()}>Simpan</Button>
              </div>
            }
          />
          <section className="md-card-outlined grid gap-4 p-6 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="etalase-name">Nama</Label>
              <Input id="etalase-name" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="etalase-status">Status</Label>
              <select id="etalase-status" className={FIELD} value={status} onChange={(e) => setStatus(e.target.value as ProductGroupingStatus)}>
                <option value="draft">Draft</option>
                <option value="published">Published</option>
              </select>
            </div>
            <div className="grid gap-2 sm:col-span-2">
              <Label htmlFor="etalase-description">Deskripsi</Label>
              <Input id="etalase-description" value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>
          </section>

          <section className="md-card-outlined space-y-3 p-6">
            <h2 className="type-h2">Produk</h2>
            {memberIds.length === 0 && <p className="text-sm text-muted-foreground">Belum ada produk.</p>}
            <ul className="divide-y rounded-lg border">
              {memberIds.map((pid, i) => {
                const p = byId.get(pid);
                return (
                  <li key={pid} className="flex items-center justify-between gap-3 px-3 py-2">
                    <span className="min-w-0 truncate">
                      <span className="font-medium">{p?.name ?? pid}</span>{" "}
                      {p && <span className="text-xs text-muted-foreground">{formatRupiah(p.price)}</span>}
                    </span>
                    <span className="flex items-center gap-1">
                      <Button type="button" size="icon" variant="ghost" className="size-7" aria-label="Naik" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp className="size-4" aria-hidden /></Button>
                      <Button type="button" size="icon" variant="ghost" className="size-7" aria-label="Turun" disabled={i === memberIds.length - 1} onClick={() => move(i, 1)}><ArrowDown className="size-4" aria-hidden /></Button>
                      <Button type="button" size="icon" variant="ghost" className="size-7" aria-label="Keluarkan" onClick={() => setMemberIds(memberIds.filter((x) => x !== pid))}><X className="size-4" aria-hidden /></Button>
                    </span>
                  </li>
                );
              })}
            </ul>
            <Input aria-label="Cari produk" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari produk untuk ditambahkan..." />
            <ul className="max-h-60 divide-y overflow-auto rounded-lg border">
              {candidates.map((p) => (
                <li key={p.id}>
                  <button type="button" className="flex w-full items-center justify-between px-3 py-2 text-left hover:bg-muted" onClick={() => setMemberIds([...memberIds, p.id])}>
                    <span className="truncate">{p.name}</span>
                    <span className="text-xs text-muted-foreground">{formatRupiah(p.price)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
