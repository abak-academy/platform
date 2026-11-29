"use client";

import { useEffect, useRef, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useAdminCourses } from "@/lib/hooks/admin-courses";
import { useExams } from "@/lib/hooks/admin-exams";
import { useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import { usePresignUpload } from "@/lib/hooks/students";
import { toast } from "sonner";
import { ApiError, fileUrl } from "@/lib/api";
import { ProductSpecsEditor } from "@/components/admin/ProductSpecsEditor";
import { AgreementCheckboxEditor } from "@/components/admin/AgreementCheckboxEditor";
import { PartnerAccessSection, usePartnerAccessDraft } from "@/components/admin/PartnerAccessSection";
import type { EventStage, Product, ProductType, ProductStatus, ProductSpec, ProductAgreementCheckbox, ProductRelation, AdminCreateProductInput, AdminUpdateProductInput } from "@/lib/types";
import { hasCapability, useResolvedRole } from "@/lib/hooks/use-capability";
import { useAdminProduct, useUpdateProductRelations } from "@/lib/hooks/admin-products";
import { useTranslation } from "@/lib/i18n";
import { writableProductTypes } from "@/lib/product-types";

interface ProductModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  product?: Product | null;
  onSubmit: (input: AdminCreateProductInput | AdminUpdateProductInput) => void;
  isPending: boolean;
}

const SELECT_CLASS =
  "h-9 w-full rounded-md border border-input bg-transparent px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50";

const PRODUCT_STATUSES: ProductStatus[] = ["draft", "published", "hidden", "archived"];

const TYPE_LABELS: Record<ProductType, string> = {
  book: "Buku",
  course: "Kursus",
  exam: "Ujian",
  merchandise: "Merchandise",
  medal: "Medali",
};

const STATUS_LABELS: Record<ProductStatus, string> = {
  draft: "Draft",
  published: "Dipublikasikan",
  hidden: "Disembunyikan",
  archived: "Diarsipkan",
};

// datetime-local <-> ISO conversions for the availability window.
function toLocalInput(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function fromLocalInput(v: string): string | null {
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

// Other types read empty stock as 0.
function stockForType(type: ProductType | "", stock: string, quotaLimited: boolean): number | null {
  if (type === "exam" && !quotaLimited) return null;
  return Number(stock);
}

export function ProductModal({ open, onOpenChange, product, onSubmit, isPending }: ProductModalProps) {
  const isEdit = Boolean(product);
  const { role } = useResolvedRole();
  const { t } = useTranslation();
  const detail = useAdminProduct(product?.id, open);
  const relations = useUpdateProductRelations();
  const [editingRelations, setEditingRelations] = useState(false);
  const [relationError, setRelationError] = useState<string | null>(null);
  const productTypes = writableProductTypes(role);
  const [name, setName] = useState("");
  const [type, setType] = useState<ProductType | "">("");
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("");
  const [quotaLimited, setQuotaLimited] = useState(false);
  const [weight, setWeight] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [imageUploading, setImageUploading] = useState(false);
  const [status, setStatus] = useState<ProductStatus>("draft");
  const [description, setDescription] = useState("");
  const [courseIds, setCourseIds] = useState<string[]>([]);
  const [examIds, setExamIds] = useState<string[]>([]);
  const [availableFrom, setAvailableFrom] = useState("");
  const [availableUntil, setAvailableUntil] = useState("");
  const [specs, setSpecs] = useState<ProductSpec[]>([]);
  const [stages, setStages] = useState<EventStage[]>([]);
  const [gradeMin, setGradeMin] = useState("");
  const [gradeMax, setGradeMax] = useState("");
  const [agreementCheckboxes, setAgreementCheckboxes] = useState<ProductAgreementCheckbox[]>([]);
  const { data: courses } = useAdminCourses();
  const [examSearch, setExamSearch] = useState("");
  const examQ = useDebouncedValue(examSearch).trim();
  const { data: examsResp } = useExams(examQ ? { q: examQ } : undefined);
  const presign = usePresignUpload();
  const imageInputRef = useRef<HTMLInputElement>(null);
  const exams = examsResp?.data ?? [];

  useEffect(() => {
    if (open) {
      setExamSearch("");
      setEditingRelations(false);
      setRelationError(null);
      if (product) {
        setName(product.name ?? "");
        setType(product.type ?? "");
        setPrice(String(product.price ?? ""));
        setQuotaLimited(product.stock_limited ?? false);
        setStock(product.stock != null && (product.type !== "exam" || product.stock_limited) ? String(product.stock) : "");
        setWeight(product.weight_grams != null ? String(product.weight_grams) : "");
        setImageUrl(product.image_url ?? "");
        setStatus(product.status ?? "draft");
        setDescription(product.description ?? "");
        setCourseIds([]);
        setExamIds([]);
        setAvailableFrom(toLocalInput(product.available_from));
        setAvailableUntil(toLocalInput(product.available_until));
        setSpecs(product.specs ?? []);
        setStages(product.stages ?? []);
        setGradeMin(product.grade_min != null ? String(product.grade_min) : "");
        setGradeMax(product.grade_max != null ? String(product.grade_max) : "");
        setAgreementCheckboxes(product.agreement_checkboxes ?? []);
      } else {
        setName("");
        setType("");
        setPrice("");
        setStock("");
        setQuotaLimited(false);
        setWeight("");
        setImageUrl("");
        setStatus("draft");
        setDescription("");
        setCourseIds([]);
        setExamIds([]);
        setAvailableFrom("");
        setAvailableUntil("");
        setSpecs([]);
        setStages([]);
        setGradeMin("");
        setGradeMax("");
        setAgreementCheckboxes([]);
      }
    }
  }, [open, product]);

  useEffect(() => {
    if (open && isEdit && !editingRelations) {
      setCourseIds(detail.data?.course_ids ?? []);
      setExamIds(detail.data?.exam_ids ?? []);
    }
  }, [open, isEdit, editingRelations, detail.data]);

  const showStock = type === "book" || type === "merchandise" || type === "medal" || type === "exam";
  const showWeight = type === "book" || type === "merchandise" || type === "medal";

  async function handleImageSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageUploading(true);
    try {
      const presigned = await presign.mutateAsync({ filename: file.name, content_type: file.type, kind: "product" });
      const res = await fetch(presigned.url, {
        method: "PUT",
        body: file,
        headers: { "Content-Type": file.type },
      });
      if (!res.ok) throw new Error(`Upload failed: ${res.status}`);
      setImageUrl(presigned.key);
    } catch {
      // upload failed; leave existing image untouched
    } finally {
      setImageUploading(false);
      if (imageInputRef.current) imageInputRef.current.value = "";
    }
  }
  const effectiveType = isEdit ? product?.type : type;
  const showCourses = effectiveType === "course";
  const showExams = effectiveType === "exam";
  const showLevel = isEdit && product?.type === "exam";
  const canSubmit =
    name.trim() !== "" &&
    !(showLevel && gradeRangeInvalid(gradeMin, gradeMax)) &&
    (isEdit || type !== "") &&
    price !== "" &&
    (type !== "exam" || !quotaLimited || (stock.trim() !== "" && Number.isInteger(Number(stock)) && Number(stock) >= 0)) &&
    (isEdit || !showCourses || courseIds.length > 0) &&
    (isEdit || !showExams || examIds.length > 0);

  const canEditAccess = isEdit && Boolean(product) && (product?.type === "exam" || product?.type === "course") && hasCapability(role, "affiliates:*");
  const accessDraft = usePartnerAccessDraft(canEditAccess ? (product?.id ?? null) : null);

  // The Mitra access has its own endpoint; it is saved first so a refused access
  // stops the whole save instead of leaving the form half applied.
  async function saveAccessThen(send: () => void) {
    if (canEditAccess && accessDraft.dirty) {
      if (!accessDraft.valid) {
        toast.error("Pilih minimal satu Mitra untuk akses Mitra terpilih.");
        return;
      }
      try {
        await accessDraft.save();
      } catch (err) {
        toast.error(err instanceof ApiError ? err.message : "Gagal menyimpan akses Mitra");
        return;
      }
    }
    send();
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit || isPending || editingRelations || relations.isPending) return;

    const base = {
      name: name.trim(),
      description: description.trim() || undefined,
      price: Number(price),
    };

    if (isEdit) {
      const input: AdminUpdateProductInput = {
        ...base,
        status,
        // Always send the window on update so clearing a field persists (the
        // backend preserves only when the key is absent).
        available_from: fromLocalInput(availableFrom),
        available_until: fromLocalInput(availableUntil),
        ...(showStock ? { stock: stockForType(type, stock, quotaLimited) } : {}),
        ...(showWeight && weight !== "" ? { weight_grams: Number(weight) } : {}),
        ...(imageUrl !== "" ? { image_url: imageUrl } : {}),
        specs: specs.filter((s) => s.label.trim() !== "" && s.value.trim() !== ""),
        ...(showLevel ? levelPayload(stages, gradeMin, gradeMax) : {}),
        agreement_checkboxes: agreementCheckboxes.filter((c) => c.title.trim() !== "" && c.body.trim() !== ""),
      };
      void saveAccessThen(() => onSubmit(input));
      return;
    }

    if (!type) return;
    const input: AdminCreateProductInput = {
      ...base,
      type,
      ...(availableFrom ? { available_from: fromLocalInput(availableFrom) } : {}),
      ...(availableUntil ? { available_until: fromLocalInput(availableUntil) } : {}),
      ...(showStock ? { stock: stockForType(type, stock, quotaLimited) } : {}),
      ...(showWeight && weight !== "" ? { weight_grams: Number(weight) } : {}),
      ...(imageUrl !== "" ? { image_url: imageUrl } : {}),
      specs: specs.filter((s) => s.label.trim() !== "" && s.value.trim() !== ""),
      agreement_checkboxes: agreementCheckboxes.filter((c) => c.title.trim() !== "" && c.body.trim() !== ""),
      ...(showCourses && courseIds.length > 0 ? { course_ids: courseIds } : {}),
      ...(showExams && examIds.length > 0 ? { exam_ids: examIds } : {}),
    };
    void saveAccessThen(() => onSubmit(input));
  }

  const readOnlyRelations = isEdit && !editingRelations;
  const relationInputsDisabled = isPending || relations.isPending;
  const linked = detail.data?.relations ?? [];
  const linkedTitles = linked.map((r) => r.title).filter((title) => title !== "");
  const withLinked = (items: ProductRelation[], searching: boolean) => {
    if (!editingRelations) return items;
    const resolved = items.map((i) => linked.find((r) => r.id === i.id) ?? i);
    return searching ? resolved : [...linked, ...resolved.filter((i) => !linked.some((r) => r.id === i.id))];
  };
  const displayedExams = withLinked(exams, examQ !== "");
  const displayedCourses = withLinked(courses ?? [], false);

  async function handleRelationChange() {
    if (!product || !hasCapability(role, "product-relations:write") || !editingRelations || relations.isPending) return;
    setRelationError(null);
    try {
      await relations.mutateAsync({
        id: product.id,
        input: showExams ? { exam_ids: examIds } : { course_ids: courseIds },
      });
      setExamSearch("");
      setEditingRelations(false);
    } catch (err) {
      setRelationError(t(
        err instanceof ApiError && err.status === 409
          ? "product_relations_locked"
          : "product_relations_failed"
      ));
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* A book carries eight specification rows, which pushed the dialog past
          the viewport and took the title and the Save button off screen with
          it. The body scrolls; the header and footer stay put. */}
      <DialogContent className="flex flex-col gap-0 overflow-hidden p-0 sm:max-w-[740px]">
        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <DialogHeader className="shrink-0 border-b px-6 py-5">
            <DialogTitle>{isEdit ? "Ubah produk" : "Tambah produk"}</DialogTitle>
            <DialogDescription>
              {isEdit ? "Perbarui metadata produk." : "Tambahkan produk baru ke katalog."}
            </DialogDescription>
          </DialogHeader>

          <div className="min-h-0 flex-1 space-y-7 overflow-y-auto px-6 py-5">
            <Section title="Produk">
              <div className="grid gap-2">
                <Label htmlFor="product-name">Nama</Label>
                <Input
                  id="product-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Nama produk"
                  disabled={isPending}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="grid gap-2">
                  <Label htmlFor="product-type">Jenis</Label>
                  <select
                    id="product-type"
                    value={type}
                    onChange={(e) => {
                      const nextType = e.target.value as ProductType;
                      if (type === "exam" || nextType === "exam") setStock("");
                      setType(nextType);
                      setQuotaLimited(false);
                    }}
                    disabled={isEdit || isPending}
                    className={SELECT_CLASS}
                  >
                    <option value="" disabled>Pilih jenis</option>
                    {productTypes.map((t) => (
                      <option key={t} value={t}>
                        {TYPE_LABELS[t]}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="product-price">Harga (IDR)</Label>
                  <Input
                    id="product-price"
                    type="number"
                    min={0}
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder="0"
                    disabled={isPending}
                  />
                </div>
              </div>

              {isEdit && (
                <div className="grid gap-2 sm:max-w-[calc(50%-0.5rem)]">
                  <Label htmlFor="product-status">Status</Label>
                  <select
                    id="product-status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as ProductStatus)}
                    disabled={isPending}
                    className={SELECT_CLASS}
                  >
                    {PRODUCT_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {STATUS_LABELS[s]}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </Section>

            {isEdit && (showCourses || showExams) && detail.isPending && <p>{t("product_relations_loading")}</p>}
            {isEdit && (showCourses || showExams) && detail.isError && (
              <div role="alert">
                <p>{t("product_relations_load_failed")}</p>
                <Button type="button" variant="outline" onClick={() => detail.refetch()}>{t("product_relations_retry")}</Button>
              </div>
            )}

            {showCourses && (!isEdit || detail.data) && (
              <Section title="Kursus terkait">
                {readOnlyRelations ? (
                  <LinkedTitles titles={linkedTitles} empty="Belum ada kursus." />
                ) : (
                  <div className="max-h-40 overflow-y-auto rounded-md border border-input p-2">
                    {displayedCourses.length === 0 ? (
                      <p className="px-1 py-2 text-sm text-muted-foreground">Belum ada kursus.</p>
                    ) : (
                      displayedCourses.map((c) => {
                        const checked = courseIds.includes(c.id);
                        return (
                          <label key={c.id} className="flex items-center gap-2 px-1 py-1.5 text-sm">
                            <input
                              type="checkbox"
                              checked={checked}
                              disabled={relationInputsDisabled}
                              onChange={(e) =>
                                setCourseIds((prev) =>
                                  e.target.checked ? [...prev, c.id] : prev.filter((id) => id !== c.id)
                                )
                              }
                            />
                            <span>{c.title}</span>
                          </label>
                        );
                      })
                    )}
                  </div>
                )}
              </Section>
            )}

            {showExams && (!isEdit || detail.data) && (
              <Section title="Ujian terkait">
                {!readOnlyRelations && (
                  <div className="flex items-center gap-2">
                    <Input
                      disabled={isPending || relations.isPending}
                      value={examSearch}
                      onChange={(e) => setExamSearch(e.target.value)}
                      placeholder="Cari ujian..."
                      aria-label="Cari ujian"
                    />
                    {(!isEdit || editingRelations) && (
                      <span className="shrink-0 text-xs text-muted-foreground">{examIds.length} dipilih</span>
                    )}
                  </div>
                )}
                {readOnlyRelations ? (
                  <LinkedTitles titles={linkedTitles} empty="Belum ada ujian." />
                ) : (
                  <div className="max-h-40 overflow-y-auto rounded-md border border-input p-2">
                    {displayedExams.length === 0 ? (
                      <p className="px-1 py-2 text-sm text-muted-foreground">Belum ada ujian.</p>
                    ) : (
                      displayedExams.map((e) => {
                        const checked = examIds.includes(e.id);
                        return (
                          <label key={e.id} className="flex items-center gap-2 px-1 py-1.5 text-sm">
                            <input
                              type="checkbox"
                              checked={checked}
                              disabled={relationInputsDisabled}
                              onChange={(ev) =>
                                setExamIds((prev) =>
                                  ev.target.checked ? [...prev, e.id] : prev.filter((id) => id !== e.id)
                                )
                              }
                            />
                            <span>{e.title}</span>
                          </label>
                        );
                      })
                    )}
                  </div>
                )}
              </Section>
            )}

            {isEdit && (showCourses || showExams) && hasCapability(role, "product-relations:write") && detail.data && !detail.isError && (
              <div className="flex flex-wrap gap-2">
                {editingRelations ? (
                  <>
                    <Button
                      type="button"
                      onClick={handleRelationChange}
                      disabled={isPending || relations.isPending || (showExams ? examIds.length === 0 : courseIds.length === 0)}
                    >
                      {t("product_relations_save")}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={relations.isPending}
                      onClick={() => {
                        setEditingRelations(false);
                        setRelationError(null);
                        setExamSearch("");
                      }}
                    >
                      {t("product_relations_cancel")}
                    </Button>
                  </>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isPending}
                    onClick={() => {
                      setEditingRelations(true);
                      setRelationError(null);
                    }}
                  >
                    {t("product_relations_change")}
                  </Button>
                )}
              </div>
            )}
            {relationError && <p role="alert" className="text-sm text-destructive">{relationError}</p>}

            {showStock && (
              <Section title="Inventaris & pengiriman">
                {type === "exam" && (
                  <div className="flex items-start justify-between gap-4 py-3">
                    <div className="space-y-0.5">
                      <div className="text-sm font-medium text-ink-900">Batasi kuota</div>
                      <div className="text-xs text-ink-500">Nonaktif: tanpa batas. Aktif: penjualan berhenti saat kuota 0.</div>
                    </div>
                    <Switch
                      checked={quotaLimited}
                      aria-label="Batasi kuota"
                      disabled={isPending}
                      onCheckedChange={(checked) => {
                        setQuotaLimited(checked);
                        setStock("");
                      }}
                    />
                  </div>
                )}
                <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2">
                  {(type !== "exam" || quotaLimited) && (
                    <div className="grid gap-2">
                      <Label htmlFor="product-stock">Stok</Label>
                      <Input
                        id="product-stock"
                        type="number"
                        min={0}
                        value={stock}
                        onChange={(e) => setStock(e.target.value)}
                        step={type === "exam" ? 1 : undefined}
                        required={type === "exam"}
                        placeholder="0"
                        disabled={isPending}
                      />
                    </div>
                  )}
                  {showWeight && (
                    <div className="grid gap-2">
                      <Label htmlFor="product-weight">Berat (gram)</Label>
                      <Input
                        id="product-weight"
                        type="number"
                        min={0}
                        value={weight}
                        onChange={(e) => setWeight(e.target.value)}
                        placeholder="0"
                        disabled={isPending}
                      />
                      <p className="text-xs text-muted-foreground">Dipakai untuk menghitung ongkir.</p>
                    </div>
                  )}
                </div>
              </Section>
            )}

            <Section title="Gambar produk">
              <div className="grid gap-2">
                <Label htmlFor="product-image">Gambar produk</Label>
                <div className="flex items-center gap-3">
                  {imageUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={fileUrl(imageUrl)}
                      alt="Pratinjau gambar"
                      className="h-16 w-16 shrink-0 rounded-md border border-input object-cover"
                    />
                  )}
                  <Input
                    id="product-image"
                    type="file"
                    accept="image/*"
                    ref={imageInputRef}
                    onChange={handleImageSelect}
                    disabled={isPending || imageUploading}
                  />
                </div>
              </div>
            </Section>

            {showLevel && (
              <Section title="Jenjang & kelas">
                <ProductLevelFields
                  idPrefix="product"
                  stages={stages}
                  gradeMin={gradeMin}
                  gradeMax={gradeMax}
                  disabled={isPending}
                  onChange={(n) => {
                    setStages(n.stages);
                    setGradeMin(n.gradeMin);
                    setGradeMax(n.gradeMax);
                  }}
                />
              </Section>
            )}

            <ProductSpecsEditor type={type as ProductType} value={specs} onChange={setSpecs} />

            <AgreementCheckboxEditor value={agreementCheckboxes} onChange={setAgreementCheckboxes} />

            <Section title="Deskripsi">
              <textarea
                id="product-description"
                aria-label="Deskripsi"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Deskripsi singkat"
                disabled={isPending}
                rows={6}
                className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50"
              />
              <p className="text-xs text-muted-foreground">
                Baris kosong memisahkan paragraf, dan halaman produk menampilkannya persis seperti yang diketik di sini.
              </p>
            </Section>

            <Section title="Ketersediaan di marketplace (opsional)">
              <p className="-mt-1 text-xs text-muted-foreground">
                Kosongkan untuk selalu tersedia. Produk hanya tampil dan bisa dibeli dalam rentang ini.
              </p>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="grid gap-1.5">
                  <Label htmlFor="product-available-from" className="text-xs font-normal text-muted-foreground">
                    Tersedia dari
                  </Label>
                  <Input
                    id="product-available-from"
                    type="datetime-local"
                    value={availableFrom}
                    onChange={(e) => setAvailableFrom(e.target.value)}
                    disabled={isPending}
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="product-available-until" className="text-xs font-normal text-muted-foreground">
                    Tersedia sampai
                  </Label>
                  <Input
                    id="product-available-until"
                    type="datetime-local"
                    value={availableUntil}
                    onChange={(e) => setAvailableUntil(e.target.value)}
                    disabled={isPending}
                  />
                </div>
              </div>
            </Section>
            {canEditAccess && <PartnerAccessSection draft={accessDraft} disabled={isPending} />}
          </div>

          <DialogFooter className="shrink-0 border-t px-6 py-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isPending}
            >
              Batal
            </Button>
            <Button type="submit" disabled={!canSubmit || isPending || editingRelations || relations.isPending}>
              {isPending ? "Menyimpan..." : "Simpan"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// Each group gets a heading on a hairline so the form reads as a handful of
// topics rather than one run of fourteen fields.
const LEVEL_STAGES: EventStage[] = ["SD", "SMP", "SMA"];

export function gradeRangeInvalid(min: string, max: string): boolean {
  return min !== "" && max !== "" && Number(max) < Number(min);
}

export function levelPayload(stages: EventStage[], min: string, max: string) {
  return { stages, grade_min: min === "" ? null : Number(min), grade_max: max === "" ? null : Number(max) };
}

export function ProductLevelFields({
  stages,
  gradeMin,
  gradeMax,
  onChange,
  disabled,
  idPrefix,
}: {
  stages: EventStage[];
  gradeMin: string;
  gradeMax: string;
  onChange: (next: { stages: EventStage[]; gradeMin: string; gradeMax: string }) => void;
  disabled?: boolean;
  idPrefix: string;
}) {
  const invalid = gradeRangeInvalid(gradeMin, gradeMax);
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Jenjang">
        {LEVEL_STAGES.map((stage) => {
          const on = stages.includes(stage);
          return (
            <button
              key={stage}
              type="button"
              aria-pressed={on}
              disabled={disabled}
              onClick={() =>
                onChange({ stages: LEVEL_STAGES.filter((x) => (x === stage ? !on : stages.includes(x))), gradeMin, gradeMax })
              }
              className={`md-chip cursor-pointer text-[13px] transition-colors ${on ? "md-chip-primary ring-1 ring-[var(--md-sys-color-primary)]" : ""}`}
            >
              {stage}
            </button>
          );
        })}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="grid gap-1">
          <Label htmlFor={`${idPrefix}-grade-min`}>Kelas dari</Label>
          <Input
            id={`${idPrefix}-grade-min`}
            type="number"
            min={1}
            max={12}
            value={gradeMin}
            onChange={(e) => onChange({ stages, gradeMin: e.target.value, gradeMax })}
            disabled={disabled}
          />
        </div>
        <div className="grid gap-1">
          <Label htmlFor={`${idPrefix}-grade-max`}>Kelas sampai</Label>
          <Input
            id={`${idPrefix}-grade-max`}
            type="number"
            min={1}
            max={12}
            value={gradeMax}
            onChange={(e) => onChange({ stages, gradeMin, gradeMax: e.target.value })}
            disabled={disabled}
          />
        </div>
      </div>
      {invalid && <p role="alert" className="text-sm text-destructive">Kelas sampai tidak boleh lebih kecil dari kelas dari.</p>}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h3 className="border-b pb-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
        {title}
      </h3>
      {children}
    </section>
  );
}

function LinkedTitles({ titles, empty }: { titles: string[]; empty: string }) {
  if (titles.length === 0) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <ul className="list-disc space-y-1 pl-5 text-sm">
      {titles.map((title, i) => (
        <li key={i}>{title}</li>
      ))}
    </ul>
  );
}
