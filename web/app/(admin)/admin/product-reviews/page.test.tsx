import { beforeAll, beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as api from "@/lib/api";
import type { AdminProductReview } from "@/lib/hooks/admin-product-reviews";
import Page from "./page";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

beforeAll(() => {
  globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
  Element.prototype.hasPointerCapture = vi.fn(() => false);
  Element.prototype.releasePointerCapture = vi.fn();
  Element.prototype.scrollIntoView = vi.fn();
});

const products = [
  { id: "p1", type: "medal", name: "Medali IKLC", price: 150000 },
  { id: "p3", type: "medal", name: "Medali INYSIA", price: 150000 },
  { id: "p2", type: "merchandise", name: "Kaos KREASI", price: 65000 },
];

const reviews: AdminProductReview[] = [
  { id: "r1", product_id: "p1", product_name: "Medali IKLC", product_type: "medal", product_image_url: "", product_price: 150000, product_stock: 50, product_stock_limited: true, rating: 5, comment: "Bagus sekali", reviewer_name: "Budi", status: "published", created_at: "2026-11-01T03:00:00Z" },
  { id: "r2", product_id: "p2", product_name: "Kaos KREASI", product_type: "merchandise", product_image_url: "product/p2/kaos.png", product_price: 65000, product_stock: 0, product_stock_limited: true, rating: 1, comment: "Kasar", reviewer_name: "Sari", status: "hidden", created_at: "2026-11-02T03:00:00Z" },
];

let calls: { path: string; init?: RequestInit }[];

beforeEach(() => {
  calls = [];
  vi.spyOn(api, "authFetch").mockImplementation((async (path: string, init?: RequestInit) => {
    calls.push({ path, init });
    if (path.startsWith("/admin/products")) {
      const type = new URLSearchParams(path.split("?")[1] ?? "").get("type");
      return { data: products.filter((p) => !type || p.type === type) };
    }
    if (init?.method === "PATCH") return { ...reviews[0], status: "hidden" };
    return { data: reviews, total: 2 };
  }) as typeof api.authFetch);
});
afterEach(() => vi.restoreAllMocks());

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <Page />
    </QueryClientProvider>,
  );
}

describe("admin product reviews", () => {
  it("renders rows with rating, status and the right action", async () => {
    renderPage();
    const row = await screen.findByRole("article", { name: "Ulasan Medali IKLC oleh Budi" });
    expect(row).toHaveTextContent("Bagus sekali");
    expect(row.querySelector('[aria-label="Rating 5 dari 5"]')).not.toBeNull();
    expect(row).toHaveTextContent("Sembunyikan");
    expect(screen.getByRole("article", { name: "Ulasan Kaos KREASI oleh Sari" })).toHaveTextContent("Tampilkan");
    expect(calls.find((c) => c.path.startsWith("/admin/product-reviews"))?.path).toBe("/admin/product-reviews?limit=20&offset=0");
  });

  it("sends the search text in the query string", async () => {
    renderPage();
    await screen.findByRole("article", { name: "Ulasan Medali IKLC oleh Budi" });
    await userEvent.type(screen.getByRole("searchbox"), "kaos");
    await waitFor(() => expect(calls.some((c) => c.path === "/admin/product-reviews?q=kaos&limit=20&offset=0")).toBe(true));
  });

  it("hides a published review with PATCH and refetches the list", async () => {
    renderPage();
    const row = await screen.findByRole("article", { name: "Ulasan Medali IKLC oleh Budi" });
    const before = calls.length;
    await userEvent.click(row.querySelector("button")!);
    await waitFor(() => expect(calls.some((c) => c.path === "/admin/product-reviews/r1" && c.init?.method === "PATCH")).toBe(true));
    expect(JSON.parse(calls.find((c) => c.init?.method === "PATCH")!.init!.body as string)).toEqual({ status: "hidden" });
    await waitFor(() => expect(calls.filter((c) => !c.init?.method).length).toBeGreaterThan(before));
  });

  it("links each review to its product page, at the reviews section, in a new tab", async () => {
    renderPage();
    const link = await screen.findByRole("link", { name: /Medali IKLC/ });
    expect(link).toHaveAttribute("href", "/catalog/p1#ulasan");
    expect(link).toHaveAttribute("target", "_blank");
  });

  it("shows the product type, price and remaining stock, flagging sold out", async () => {
    renderPage();
    expect(await screen.findByText("Medali · Rp150.000 · Stok 50")).toBeInTheDocument();
    expect(screen.getByText("Merchandise · Rp65.000 · Stok habis")).toHaveClass("text-danger");
  });

  it("shows the product photo next to the name, or a placeholder when there is none", async () => {
    const { container } = renderPage();
    await screen.findByText("Medali · Rp150.000 · Stok 50");
    const imgs = container.querySelectorAll("article img");
    expect(imgs).toHaveLength(1);
    expect(imgs[0].getAttribute("src")).toContain("product/p2/kaos.png");
  });

  it("splits a page into two columns of equal size, reading down each", async () => {
    renderPage();
    await screen.findByRole("article", { name: /Medali IKLC/ });
    const cols = document.querySelectorAll(".lg\\:grid-cols-2 > div");
    expect(cols).toHaveLength(2);
    expect(cols[0].querySelectorAll("article")).toHaveLength(1);
    expect(cols[1].querySelectorAll("article")).toHaveLength(1);
  });

  const pick = async (field: string, name: string) => {
    await userEvent.click(screen.getByRole("combobox", { name: field }));
    await userEvent.click(await screen.findByRole("option", { name }));
  };

  it("keeps the product filter inert until a type is chosen, then fetches and lists only that type", async () => {
    renderPage();
    await screen.findByRole("article", { name: "Ulasan Medali IKLC oleh Budi" });
    await userEvent.click(screen.getByRole("button", { name: "Filter" }));
    expect(screen.getByRole("combobox", { name: "Produk" })).toBeDisabled();
    expect(calls.some((c) => c.path.startsWith("/admin/products"))).toBe(false);

    await pick("Jenis produk", "Medali");
    await waitFor(() => expect(calls.some((c) => c.path === "/admin/products?type=medal")).toBe(true));
    await waitFor(() => expect(screen.getByRole("combobox", { name: "Produk" })).toBeEnabled());
    await waitFor(() => expect(calls.some((c) => c.path === "/admin/product-reviews?product_type=medal&limit=20&offset=0")).toBe(true));

    await userEvent.click(screen.getByRole("combobox", { name: "Produk" }));
    expect(await screen.findByRole("option", { name: "Medali INYSIA" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Kaos KREASI" })).not.toBeInTheDocument();
  });

  it("filters to one product and drops it when the type changes", async () => {
    renderPage();
    await screen.findByRole("article", { name: "Ulasan Medali IKLC oleh Budi" });
    await userEvent.click(screen.getByRole("button", { name: "Filter" }));
    await pick("Jenis produk", "Merchandise");
    await pick("Produk", "Kaos KREASI");
    await waitFor(() => expect(calls.some((c) => c.path === "/admin/product-reviews?product_type=merchandise&product_id=p2&limit=20&offset=0")).toBe(true));

    await pick("Jenis produk", "Medali");
    await waitFor(() => expect(calls.at(-1)?.path).toBe("/admin/product-reviews?product_type=medal&limit=20&offset=0"));
  });
});
