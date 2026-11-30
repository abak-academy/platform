"use client";

import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch, authFetch } from "@/lib/api";
import { productsKeys } from "@/lib/hooks/products";
import type { MyProductReview, ProductReviewsResponse } from "@/lib/types";

export const productReviewsKeys = {
  list: (id: string) => ["product-reviews", id, "list"] as const,
  mine: (id: string) => ["product-reviews", id, "mine"] as const,
};

export function useProductReviews(productId: string, limit = 20) {
  return useInfiniteQuery({
    queryKey: productReviewsKeys.list(productId),
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      apiFetch<ProductReviewsResponse>(
        `/products/${encodeURIComponent(productId)}/reviews?limit=${limit}&offset=${pageParam}`,
      ),
    getNextPageParam: (last, pages) => {
      const loaded = pages.reduce((n, p) => n + (p.reviews?.length ?? 0), 0);
      return (last.reviews?.length ?? 0) > 0 && loaded < last.total ? loaded : undefined;
    },
    enabled: Boolean(productId),
  });
}

export function useMyReview(productId: string, enabled: boolean) {
  return useQuery({
    queryKey: productReviewsKeys.mine(productId),
    queryFn: () =>
      authFetch<MyProductReview>(`/products/${encodeURIComponent(productId)}/reviews/mine`, undefined, { redirectOn401: false }),
    enabled: enabled && Boolean(productId),
  });
}

export function useSaveMyReview(productId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { rating: number; comment: string }) =>
      authFetch<NonNullable<MyProductReview["review"]>>(
        `/products/${encodeURIComponent(productId)}/reviews/mine`,
        { method: "PUT", body: JSON.stringify(body) },
        { redirectOn401: false },
      ),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: productReviewsKeys.list(productId) });
      qc.invalidateQueries({ queryKey: productReviewsKeys.mine(productId) });
      qc.invalidateQueries({ queryKey: productsKeys.detail(productId) });
    },
  });
}
