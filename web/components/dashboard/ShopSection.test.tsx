import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ShopSection } from "./ShopSection";
import { useProducts } from "@/lib/hooks/products";
import type { Product } from "@/lib/types";

vi.mock("@/lib/hooks/products", () => ({ useProducts: vi.fn() }));
vi.mock("@/lib/hooks/product-groupings", () => ({ useEtalase: () => ({ data: [] }) }));

const product = (over: Partial<Product>): Product => ({ id: "p", type: "book", name: "Buku", price: 50000, stock: 5, ...over });

const refetch = vi.fn();

function setup(products: Product[], enrolled: string[] = []) {
  vi.mocked(useProducts).mockReturnValue({ data: products, isLoading: false, isError: false } as never);
  return render(<ShopSection enrolledCourseIds={enrolled} />);
}

describe("ShopSection", () => {
  it("renders heading, shop link, category chips and every product card", () => {
    setup([product({ id: "b1", name: "Buku Satu" }), product({ id: "m1", type: "merchandise", name: "Kaos" })]);
    expect(screen.getByText("Buku, kursus & perlengkapan belajar")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Ke toko/ })).toHaveAttribute("href", "/catalog");
    expect(screen.getByRole("link", { name: /Buku Satu/ })).toHaveAttribute("href", "/catalog/b1");
    expect(screen.getByText("Kaos")).toBeInTheDocument();
  });

  it("shows more than four products and never an exam product", () => {
    const products = [
      product({ id: "e", type: "exam", name: "Ujian X" }),
      ...[1, 2, 3, 4, 5].map((n) => product({ id: `b${n}`, name: `Buku ${n}` })),
    ];
    setup(products);
    expect(screen.queryByText("Ujian X")).not.toBeInTheDocument();
    expect(screen.getByText("Buku 5")).toBeInTheDocument();
  });

  it("skips owned courses and out-of-stock physical products", () => {
    setup(
      [
        product({ id: "c1", type: "course", name: "Kursus Dimiliki", course_ids: ["k1"] }),
        product({ id: "b0", name: "Buku Habis", stock: 0 }),
        product({ id: "b1", name: "Buku Ada" }),
      ],
      ["k1"],
    );
    expect(screen.queryByText("Kursus Dimiliki")).not.toBeInTheDocument();
    expect(screen.queryByText("Buku Habis")).not.toBeInTheDocument();
    expect(screen.getByText("Buku Ada")).toBeInTheDocument();
  });

  it("filters by search text locally", async () => {
    setup([product({ id: "b1", name: "Buku Satu" }), product({ id: "b2", name: "Buku Dua" })]);
    await userEvent.type(screen.getByRole("textbox"), "Dua");
    expect(screen.queryByText("Buku Satu")).not.toBeInTheDocument();
    expect(screen.getByText("Buku Dua")).toBeInTheDocument();
  });

  it("shows the skeleton while loading", () => {
    vi.mocked(useProducts).mockReturnValue({ data: undefined, isLoading: true, isError: false } as never);
    render(<ShopSection enrolledCourseIds={[]} />);
    expect(screen.getByText("Buku, kursus & perlengkapan belajar")).toBeInTheDocument();
    expect(screen.getByTestId("catalog-skeleton")).toBeInTheDocument();
  });

  it("shows the empty-filter message when search matches nothing", async () => {
    setup([product({ id: "b1", name: "Buku Satu" })]);
    await userEvent.type(screen.getByRole("textbox"), "zzz");
    expect(screen.queryByText("Buku Satu")).not.toBeInTheDocument();
    expect(screen.getByText("Belum ada produk pada kategori ini.")).toBeInTheDocument();
  });

  it("shows the error and retries", async () => {
    refetch.mockReset();
    vi.mocked(useProducts).mockReturnValue({ data: undefined, isLoading: false, isError: true, error: new Error("boom"), refetch } as never);
    render(<ShopSection enrolledCourseIds={[]} />);
    await userEvent.click(screen.getByRole("button", { name: "Coba lagi" }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it("renders nothing when no product is visible", () => {
    const { container } = setup([product({ id: "b0", stock: 0 }), product({ id: "e", type: "exam" })]);
    expect(container).toBeEmptyDOMElement();
  });

  it("does not mark embedded cards as priority images", () => {
    setup([product({ id: "b1", name: "Buku Satu", image_url: "https://cdn.test/c.png" })]);
    const img = screen.getByAltText("Buku Satu");
    expect(img).toHaveAttribute("loading", "lazy");
    expect(img).not.toHaveAttribute("fetchpriority");
  });

  it("has no fixed min height when embedded", () => {
    const { container } = setup([product({ id: "b1" })]);
    expect(container.querySelector(".min-h-\\[32rem\\]")).toBeNull();
  });
});
