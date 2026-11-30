import { beforeAll, beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as api from "@/lib/api";
import type { AdminEtalase } from "@/lib/types";
import EtalaseListPage from "./page";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

beforeAll(() => {
  globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
});

const shelves: AdminEtalase[] = [
  { id: "e1", name: "Medali IKLC", kind: "etalase", description: "Medali kejuaraan", status: "published", display_order: 0, product_count: 3, covers: [] },
  { id: "e2", name: "Medali KREASI", kind: "etalase", description: "", status: "draft", display_order: 1, product_count: 2, covers: [] },
];

let calls: { path: string; init?: RequestInit }[];

beforeEach(() => {
  calls = [];
  vi.spyOn(api, "authFetch").mockImplementation((async (path: string, init?: RequestInit) => {
    calls.push({ path, init });
    if (path === "/admin/product-groupings?kind=etalase") return { data: shelves };
    return {};
  }) as typeof api.authFetch);
});
afterEach(() => vi.restoreAllMocks());

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <EtalaseListPage />
    </QueryClientProvider>,
  );
}

describe("etalase list", () => {
  it("renders one card per etalase with product counts and status", async () => {
    renderPage();
    const card = await screen.findByRole("article", { name: "Medali IKLC" });
    expect(card).toHaveTextContent("3 produk");
    expect(card).toHaveTextContent("Tampil di Toko");
    expect(screen.getByRole("article", { name: "Medali KREASI" })).toHaveTextContent("Draft");
  });

  it("publishes a draft etalase from its switch", async () => {
    renderPage();
    await screen.findByRole("article", { name: "Medali KREASI" });
    await userEvent.click(screen.getByRole("switch", { name: "Tampilkan Medali KREASI di Toko" }));
    await waitFor(() => expect(calls.some((c) => c.path === "/admin/product-groupings/e2" && c.init?.method === "PATCH")).toBe(true));
    expect(JSON.parse(calls.find((c) => c.init?.method === "PATCH")!.init!.body as string)).toEqual({ status: "published" });
  });

  it("creates with kind etalase", async () => {
    renderPage();
    await screen.findByRole("article", { name: "Medali IKLC" });
    await userEvent.click(screen.getByRole("button", { name: "Tambah etalase" }));
    await userEvent.type(await screen.findByLabelText("Nama etalase"), "Medali INYSIA");
    await userEvent.click(screen.getByRole("button", { name: "Buat etalase" }));
    await waitFor(() => expect(calls.some((c) => c.init?.method === "POST")).toBe(true));
    expect(JSON.parse(calls.find((c) => c.init?.method === "POST")!.init!.body as string)).toEqual({ name: "Medali INYSIA", kind: "etalase" });
  });
});
