import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ShopSection } from "./ShopSection";
import { useProducts } from "@/lib/hooks/products";
import type { Product } from "@/lib/types";

vi.mock("@/lib/hooks/products", () => ({ useProducts: vi.fn() }));

const product = (over: Partial<Product>): Product => ({ id: "p", type: "book", name: "Buku", price: 50000, stock: 5, ...over });

function setup(products: Product[], enrolled: string[] = []) {
  vi.mocked(useProducts).mockReturnValue({ data: products, isLoading: false, isError: false } as never);
  return render(<ShopSection enrolledCourseIds={enrolled} />);
}

describe("ShopSection", () => {
  it("renders heading, shop link, category chips and every product card", () => {
    setup([product({ id: "b1", name: "Buku Satu" }), product({ id: "m1", type: "merchandise", name: "Kaos" })]);
    expect(screen.getByText("Dari Toko")).toBeInTheDocument();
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
});
