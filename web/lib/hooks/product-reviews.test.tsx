import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as api from "@/lib/api";
import { useMyReview, useProductReviews, useSaveMyReview } from "./product-reviews";

function wrapper({ children }: { children: React.ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

const summary = { avg: 4, count: 3, distribution: [0, 0, 1, 1, 1] };
const rev = (id: string) => ({ id, rating: 4, comment: "", reviewer: "A.", created_at: "2026-01-01T00:00:00Z" });

afterEach(() => vi.restoreAllMocks());

describe("useProductReviews", () => {
  it("pages by offset until total is loaded", async () => {
    const spy = vi
      .spyOn(api, "apiFetch")
      .mockResolvedValueOnce({ summary, reviews: [rev("1"), rev("2")], total: 3 })
      .mockResolvedValueOnce({ summary, reviews: [rev("3")], total: 3 });

    const { result } = renderHook(() => useProductReviews("p1", 2), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(spy).toHaveBeenLastCalledWith("/products/p1/reviews?limit=2&offset=0");
    expect(result.current.hasNextPage).toBe(true);

    await act(async () => {
      await result.current.fetchNextPage();
    });
    expect(spy).toHaveBeenLastCalledWith("/products/p1/reviews?limit=2&offset=2");
    await waitFor(() => expect(result.current.hasNextPage).toBe(false));
  });
});

describe("useMyReview", () => {
  it("does not fetch while disabled", () => {
    const spy = vi.spyOn(api, "authFetch");
    renderHook(() => useMyReview("p1", false), { wrapper });
    expect(spy).not.toHaveBeenCalled();
  });
});

describe("useSaveMyReview", () => {
  it("PUTs the review body", async () => {
    const spy = vi.spyOn(api, "authFetch").mockResolvedValueOnce({ id: "r1" });
    const { result } = renderHook(() => useSaveMyReview("p1"), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ rating: 5, comment: "bagus" });
    });
    expect(spy).toHaveBeenCalledWith(
      "/products/p1/reviews/mine",
      { method: "PUT", body: JSON.stringify({ rating: 5, comment: "bagus" }) },
      { redirectOn401: false },
    );
  });
});
