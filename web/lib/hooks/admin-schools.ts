"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { API_BASE, ApiError, authFetch } from "@/lib/api";
import type { AdminSchoolInput, AdminSchoolUpdateInput, School } from "@/lib/types";

export interface AdminSchoolsParams {
  q?: string;
  status?: string;
  provinsi_id?: string;
  kota_id?: string;
  school_type?: string;
  cursor?: string;
  limit?: number;
}

export interface AdminSchoolsResponse {
  data: School[];
  next_cursor?: string;
  total: number;
  active: number;
  students: number;
}

export const adminSchoolsKeys = {
  all: ["admin", "schools"] as const,
  list: (params?: AdminSchoolsParams) =>
    [
      ...adminSchoolsKeys.all,
      "list",
      params?.q ?? "",
      params?.status ?? "all",
      params?.provinsi_id ?? "",
      params?.kota_id ?? "",
      params?.school_type ?? "",
      params?.cursor ?? "initial",
      params?.limit ?? 20,
    ] as const,
};

function schoolFilterSearchParams(params?: AdminSchoolsParams): URLSearchParams {
  const { q, status, provinsi_id, kota_id, school_type } = params ?? {};
  const search = new URLSearchParams();
  if (q) search.set("q", q);
  if (status) search.set("status", status);
  if (provinsi_id) search.set("provinsi_id", provinsi_id);
  if (kota_id) search.set("kota_id", kota_id);
  if (school_type) search.set("school_type", school_type);
  return search;
}

export function useAdminSchools(params?: AdminSchoolsParams) {
  const { cursor, limit } = params ?? {};
  return useQuery({
    queryKey: adminSchoolsKeys.list(params),
    queryFn: async () => {
      const search = schoolFilterSearchParams(params);
      if (cursor) search.set("cursor", cursor);
      if (limit) search.set("limit", String(limit));
      const query = search.toString();
      const path = query ? `/admin/schools?${query}` : "/admin/schools";
      return authFetch<AdminSchoolsResponse>(path);
    },
  });
}

// downloadSchoolExport mirrors downloadUnitSalesCsv's fetch+blob+temporary-
// anchor pattern: a plain async helper, not a hook, since it is called
// imperatively from a click handler rather than rendered. CSV-only — the
// backend no longer offers an XLSX export.
export async function downloadSchoolExport(filters?: AdminSchoolsParams): Promise<void> {
  const { useAuthStore } = await import("@/stores/auth");
  const token = useAuthStore.getState().token;
  const params = schoolFilterSearchParams(filters);
  const res = await fetch(`${API_BASE}/admin/schools/export?${params}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) throw new ApiError(`HTTP_${res.status}`, `Failed to download schools: ${res.status}`, res.status);
  // The backend names the file (school-<timestamp>.csv) via Content-Disposition;
  // a blob download ignores that header unless we read it back out ourselves.
  const match = /filename="([^"]+)"/.exec(res.headers.get("Content-Disposition") ?? "");
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement("a");
  a.href = url;
  a.download = match?.[1] ?? "school.csv";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function useCreateSchool() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: AdminSchoolInput) =>
      authFetch<School>("/admin/schools", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: adminSchoolsKeys.all });
    },
  });
}

export function useUpdateSchool() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: { id: string } & AdminSchoolUpdateInput) =>
      authFetch<School>(`/admin/schools/${encodeURIComponent(id)}`, {
        method: "PUT",
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: adminSchoolsKeys.all });
    },
  });
}

export function useChangeSchoolStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      authFetch<School>(`/admin/schools/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: adminSchoolsKeys.all });
    },
  });
}
