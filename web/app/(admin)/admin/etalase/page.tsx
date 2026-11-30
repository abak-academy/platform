"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Store } from "lucide-react";
import { toast } from "sonner";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useAdminEtalase, useCreateProductGrouping } from "@/lib/hooks/admin-product-groupings";

export default function EtalaseListPage() {
  const router = useRouter();
  const { data, isLoading, isError } = useAdminEtalase();
  const create = useCreateProductGrouping();
  const [name, setName] = useState("");

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    try {
      const created = await create.mutateAsync({ name: name.trim(), kind: "etalase" });
      setName("");
      router.push(`/admin/etalase/${created.id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Terjadi kesalahan");
    }
  }

  return (
    <div className="flex flex-col gap-5 fade-in">
      <AdminPageHeader title="Etalase" description="Kumpulan produk di Toko (medali, merchandise, buku). Bukan event: tanpa jadwal, edisi, atau landing." />

      <form onSubmit={handleCreate} className="flex max-w-md gap-2">
        <Input aria-label="Nama etalase" value={name} onChange={(e) => setName(e.target.value)} placeholder="contoh: Medali IKLC" disabled={create.isPending} />
        <Button type="submit" disabled={create.isPending || !name.trim()}>Tambah etalase</Button>
      </form>

      {isLoading && <Skeleton className="h-24 w-full" />}
      {isError && <div className="rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-destructive">Gagal memuat etalase.</div>}
      {data && data.length === 0 && <EmptyState icon={Store} title="Belum ada etalase" />}
      {data && data.length > 0 && (
        <ul className="divide-y rounded-lg border">
          {data.map((e) => (
            <li key={e.id}>
              <Link href={`/admin/etalase/${e.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-muted">
                <span className="font-medium">{e.name}</span>
                <span className="flex items-center gap-3 text-sm text-muted-foreground">
                  {e.product_count} produk
                  <Badge variant={e.status === "published" ? "default" : "secondary"}>{e.status === "published" ? "Published" : "Draft"}</Badge>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
