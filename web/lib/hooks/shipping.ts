"use client";

import { useMutation } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import type { CourierRate } from "@/lib/types";

// The endpoint is public and a guest has no session, so this skips authFetch
// (its 401 path hard-navigates to /login).
export function useShippingQuote() {
  return useMutation({
    mutationFn: (input: { destination_postal_code: string; weight_grams: number }) =>
      apiFetch<{ rates: CourierRate[] | null }>("/orders/shipping", {
        method: "POST",
        body: JSON.stringify(input),
      }).then((res) => res.rates ?? []),
  });
}
