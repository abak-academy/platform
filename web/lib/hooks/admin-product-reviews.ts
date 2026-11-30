"use client";

import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { authFetch } from "@/lib/api";

export type ReviewStatus = "published" | "hidden";

export interface AdminProductReview {
  id: string;
  product_id: string;
  product_name: string;
  product_type: string;
  product_image_url: string;
  product_price: number;
  product_stock: number;
  product_stock_limited: boolean;
  rating: number;
  comment: string;
  reviewer_name: string;
  status: ReviewStatus;
  created_at: string;
}

export interface AdminProductReviewsParams {
  status?: string;
  q?: string;
  product_type?: string;
  product_id?: string;
  limit: number;
  offset: number;
}

export const adminProductReviewsKeys = {
  all: ["admin", "product-reviews"] as const,
  list: (p: AdminProductReviewsParams) => [...adminProductReviewsKeys.all, "list", p] as const,
};

export function useAdminProductReviews(params: AdminProductReviewsParams) {
  return useQuery({
    queryKey: adminProductReviewsKeys.list(params),
    queryFn: () => {
      const sp = new URLSearchParams();
      if (params.status) sp.set("status", params.status);
      if (params.q) sp.set("q", params.q);
      if (params.product_type) sp.set("product_type", params.product_type);
      if (params.product_id) sp.set("product_id", params.product_id);
      sp.set("limit", String(params.limit));
      sp.set("offset", String(params.offset));
      return authFetch<{ data: AdminProductReview[]; total: number }>(`/admin/product-reviews?${sp}`);
    },
  });
}

export function useSetProductReviewStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: ReviewStatus }) =>
      authFetch<AdminProductReview>(`/admin/product-reviews/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: adminProductReviewsKeys.all }),
  });
}

export interface ReviewProductOption {
  id: string;
  name: string;
}

// Fetches only the chosen type's products, and nothing until a type is chosen.
export function useProductsOfType(type: string) {
  const query = useInfiniteQuery({
    queryKey: ["admin", "product-reviews", "products", type],
    enabled: type !== "",
    initialPageParam: "",
    queryFn: ({ pageParam }) => {
      const sp = new URLSearchParams({ type });
      if (pageParam) sp.set("cursor", pageParam);
      return authFetch<{ data: { id: string; name: string }[] | null; next_cursor?: string }>(`/admin/products?${sp}`);
    },
    getNextPageParam: (last) => last.next_cursor || undefined,
  });
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = query;
  useEffect(() => {
    if (hasNextPage && !isFetchingNextPage) fetchNextPage();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);
  const data: ReviewProductOption[] = (type ? (query.data?.pages ?? []) : []).flatMap((pg) => (pg.data ?? []).map((p) => ({ id: p.id, name: p.name })));
  return { data, isLoading: query.isLoading };
}
