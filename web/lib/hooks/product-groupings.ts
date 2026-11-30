"use client";

import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import type { ProductGrouping } from "@/lib/types";

export const productGroupingsKeys = {
  all: ["product-groupings"] as const,
  list: () => [...productGroupingsKeys.all, "list"] as const,
};

// Published etalase (storefront shelves) only; their products come from the
// catalog list via product.grouping_id.
export function useEtalase() {
  return useQuery({
    queryKey: [...productGroupingsKeys.list(), "etalase"],
    queryFn: async () => {
      const res = await apiFetch<{ data: ProductGrouping[] }>("/product-groupings?kind=etalase");
      return res.data ?? [];
    },
  });
}

// Published groupings only — used to populate the catalog's grouping filter.
// Browsing a grouping's products goes through useProducts(type, groupingId)
// rather than a dedicated detail fetch.
export function useProductGroupings() {
  return useQuery({
    queryKey: productGroupingsKeys.list(),
    queryFn: async () => {
      const res = await apiFetch<{ data: ProductGrouping[] }>("/product-groupings");
      return res.data ?? [];
    },
  });
}
