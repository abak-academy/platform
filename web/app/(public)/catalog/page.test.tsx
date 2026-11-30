import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import CatalogPage from "./page";
import { useProducts } from "@/lib/hooks/products";
import { useAuthStore } from "@/stores/auth";
import type { Product } from "@/lib/types";

let query = "";
let etalase: unknown[] = [];
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn() }),
  usePathname: () => "/catalog",
  useSearchParams: () => new URLSearchParams(query),
}));
vi.mock("@/lib/hooks/products", () => ({ useProducts: vi.fn() }));
vi.mock("@/lib/hooks/product-groupings", () => ({
  useProductGroupings: () => ({ data: [{ id: "g1", name: "ESOLIO", status: "published", display_order: 1 }] }),
  useEtalase: () => ({ data: etalase }),
}));
const promoHook = vi.hoisted(() => vi.fn());
vi.mock("@/lib/hooks/orders", () => ({ useActivePromoCodes: promoHook }));

const product = (id: string, type: Product["type"], name: string): Product => ({
  id,
  type,
  name,
  price: 50000,
  stock_limited: true,
});
const fixture = [
  product("b1", "book", "Buku Latihan"),
  product("c1", "course", "Kursus Aljabar"),
  product("e1", "exam", "Tryout Nasional"),
];

beforeEach(() => {
  query = "";
  etalase = [];
  vi.mocked(useProducts).mockReset();
  vi.mocked(useProducts).mockReturnValue({ data: fixture, isLoading: false, isError: false } as never);
});

describe("CatalogPage", () => {
  it("shows the shop hero copy", () => {
    render(<CatalogPage />);
    expect(screen.getByRole("heading", { level: 1, name: "Buku, kursus & perlengkapan belajar" })).toBeInTheDocument();
    expect(screen.getByText("TOKO ABAK", { exact: false })).toBeInTheDocument();
    expect(
      screen.getByText("Semua yang kamu butuhkan buat latihan, belajar, dan tampil di hari lomba."),
    ).toBeInTheDocument();
  });

  it("renders no promo line and never calls a promo hook", () => {
    render(<CatalogPage />);
    expect(screen.queryByText(/promo/i)).not.toBeInTheDocument();
    expect(promoHook).not.toHaveBeenCalled();
  });

  it("keeps exam products out of the grid", () => {
    render(<CatalogPage />);
    expect(screen.getByText("Buku Latihan")).toBeInTheDocument();
    expect(screen.getByText("Kursus Aljabar")).toBeInTheDocument();
    expect(screen.queryByText("Tryout Nasional")).not.toBeInTheDocument();
    expect(document.querySelector("[data-reveal-grid]")).not.toBeNull();
  });

  it("wraps every product card for the tilt effect", () => {
    render(<CatalogPage />);
    expect(document.querySelectorAll("[data-reveal-grid] > [data-tilt]")).toHaveLength(2);
    expect(document.querySelectorAll("[data-tilt]")).toHaveLength(2);
    expect(document.querySelector("[data-tilt] [data-tilt]")).toBeNull();
  });

  it("reserves layout while loading: 10 cards with the same 5-column grid and cover height as the loaded grid", () => {
    vi.mocked(useProducts).mockReturnValue({ data: undefined, isLoading: true, isError: false } as never);
    render(<CatalogPage />);
    const sk = screen.getByTestId("catalog-skeleton");
    expect(sk.children).toHaveLength(10);
    expect(sk.className).toContain("grid-cols-2");
    expect(sk.className).toContain("lg:grid-cols-5");
    expect(sk.querySelector(".h-\\[150px\\]")).not.toBeNull();
  });

  it("loads only the first row of cover images eagerly", () => {
    const many = Array.from({ length: 6 }, (_, i) => ({
      id: `p${i}`, type: "book", name: `Buku ${i}`, price: 1000, image_url: "https://cdn.example.com/a.png",
    }));
    vi.mocked(useProducts).mockReturnValue({ data: many, isLoading: false, isError: false } as never);
    render(<CatalogPage />);
    const imgs = screen.getAllByRole("img");
    expect(imgs.map((i) => i.getAttribute("loading"))).toEqual(["eager", "eager", "eager", "eager", "lazy", "lazy"]);
  });

  describe("empty store", () => {
    beforeEach(() => {
      vi.mocked(useProducts).mockReturnValue({ data: [], isLoading: false, isError: false } as never);
    });

    it("offers a guest no dashboard link and no inert notify button", () => {
      useAuthStore.setState({ token: null });
      render(<CatalogPage />);
      expect(screen.getByRole("heading", { name: /toko/i })).toBeInTheDocument();
      expect(screen.queryByRole("link", { name: /beranda/i })).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /beritahu/i })).not.toBeInTheDocument();
    });

    it("links a signed-in student back to the dashboard", () => {
      useAuthStore.setState({ token: "tok" });
      render(<CatalogPage />);
      expect(screen.getByRole("link", { name: /beranda/i })).toHaveAttribute("href", "/dashboard");
      useAuthStore.setState({ token: null });
    });
  });

  it("has no event filter (events live on /event)", () => {
    render(<CatalogPage />);
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    expect(screen.queryByText("Semua event")).not.toBeInTheDocument();
  });

  it("preselects courses from ?type=course", () => {
    query = "type=course";
    render(<CatalogPage />);
    expect(screen.getByRole("button", { name: /Kursus/ })).toHaveAttribute("aria-pressed", "true");
  });
});

describe("CatalogPage suspense shell", () => {
  it("renders hero and skeleton grid while useSearchParams suspends", async () => {
    const nav = await import("next/navigation");
    const spy = vi.spyOn(nav, "useSearchParams").mockImplementation(() => {
      throw new Promise(() => {});
    });
    render(<CatalogPage />);
    expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
    expect(screen.getByTestId("catalog-skeleton")).toBeInTheDocument();
    expect(screen.queryByPlaceholderText(/cari/i)).not.toBeInTheDocument();
    spy.mockRestore();
  });

  it("groups products into one shelf per etalase and puts the rest under Produk lainnya", () => {
    etalase = [{ id: "s1", name: "Medali IKLC", description: "Medali kejuaraan", kind: "etalase", status: "published", display_order: 1 }];
    vi.mocked(useProducts).mockReturnValue({
      data: [{ ...product("m1", "medal", "Medali IKLC Emas"), grouping_id: "s1" }, product("b1", "book", "Buku Latihan")],
      isLoading: false,
      isError: false,
    } as never);
    render(<CatalogPage />);
    const shelf = screen.getByRole("region", { name: "Medali IKLC" });
    expect(shelf).toHaveTextContent("Medali IKLC Emas");
    expect(shelf).not.toHaveTextContent("Buku Latihan");
    expect(screen.getByRole("region", { name: "Produk lainnya" })).toHaveTextContent("Buku Latihan");
  });

  it("orders a shelf by the admin-set grouping_order, not list order", () => {
    etalase = [{ id: "s1", name: "Medali IKLC", kind: "etalase", status: "published", display_order: 1 }];
    vi.mocked(useProducts).mockReturnValue({
      data: [
        { ...product("m3", "medal", "Perunggu"), grouping_id: "s1", grouping_order: 2 },
        { ...product("m1", "medal", "Emas"), grouping_id: "s1", grouping_order: 0 },
        { ...product("m2", "medal", "Perak"), grouping_id: "s1", grouping_order: 1 },
      ],
      isLoading: false,
      isError: false,
    } as never);
    render(<CatalogPage />);
    const names = [...screen.getByRole("region", { name: "Medali IKLC" }).querySelectorAll("a")].map((a) => a.textContent);
    expect(names.map((n) => ["Emas", "Perak", "Perunggu"].findIndex((x) => n?.includes(x)))).toEqual([0, 1, 2]);
  });

  it("keeps the shelves inside a category filter and leaves other types out", () => {
    query = "type=medal";
    etalase = [{ id: "s1", name: "Medali IKLC", kind: "etalase", status: "published", display_order: 1 }];
    vi.mocked(useProducts).mockReturnValue({
      data: [
        { ...product("m1", "medal", "Medali IKLC Emas"), grouping_id: "s1" },
        product("m2", "medal", "Medali Lepas"),
        product("b1", "book", "Buku Latihan"),
      ],
      isLoading: false,
      isError: false,
    } as never);
    render(<CatalogPage />);
    expect(screen.getByRole("region", { name: "Medali IKLC" })).toHaveTextContent("Medali IKLC Emas");
    expect(screen.getByRole("region", { name: "Produk lainnya" })).toHaveTextContent("Medali Lepas");
    expect(screen.queryByText("Buku Latihan")).not.toBeInTheDocument();
  });

  it("offers a legend (desktop) and a jump bar (mobile) to each shelf when there are several", () => {
    etalase = [
      { id: "s1", name: "Medali IKLC", kind: "etalase", status: "published", display_order: 1 },
      { id: "s2", name: "Medali INYSIA", kind: "etalase", status: "published", display_order: 2 },
    ];
    vi.mocked(useProducts).mockReturnValue({
      data: [{ ...product("m1", "medal", "IKLC Emas"), grouping_id: "s1" }, { ...product("m2", "medal", "INYSIA Emas"), grouping_id: "s2" }],
      isLoading: false,
      isError: false,
    } as never);
    render(<CatalogPage />);
    const navs = screen.getAllByRole("navigation", { name: "Etalase" });
    expect(navs).toHaveLength(2);
    for (const nav of navs) {
      expect(nav).toHaveTextContent("Medali IKLC");
      expect(nav).toHaveTextContent("Medali INYSIA");
    }
    expect(screen.getByRole("button", { name: "Geser ke kiri" })).toBeDisabled();
  });
});
