import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ProductCard } from "./ProductCard";

describe("ProductCard", () => {
  it("renders the cover as a fill-fitted image, resolving object keys and preserving absolute URLs", () => {
    const { rerender } = render(
      <ProductCard
        product={{
          id: "merch-key",
          type: "merchandise",
          name: "Kaos Akademi",
          price: 75000,
          image_url: "avatars/store/tee.png",
        }}
      />,
    );

    let img = screen.getByAltText("Kaos Akademi") as HTMLImageElement;
    expect(img.src).toContain("http://localhost:8080/api/v1/files/avatars/store/tee.png");
    expect(img.className).toContain("object-cover");

    rerender(
      <ProductCard
        product={{
          id: "merch-legacy",
          type: "merchandise",
          name: "Tote Akademi",
          price: 50000,
          image_url: "https://cdn.example.com/tote.png",
        }}
      />,
    );

    img = screen.getByAltText("Tote Akademi") as HTMLImageElement;
    expect(img.src).toContain("https://cdn.example.com/tote.png");
  });

  it("keeps portrait book covers uncropped with object-contain", () => {
    render(<ProductCard product={{ id: "bk", type: "book", name: "Buku Cover", price: 1000, image_url: "https://cdn.example.com/b.png" }} />);
    expect(screen.getByAltText("Buku Cover").className).toContain("object-contain");
  });

  it("falls back to a tilted gradient icon tile on a tinted cover when there is no image", () => {
    render(
      <ProductCard product={{ id: "medal-fallback", type: "medal", name: "Medali", price: 10000 }} />,
    );

    expect(screen.queryByAltText("Medali")).toBeNull();
    expect(screen.getByTestId("product-cover").style.background).toContain("color-mix");
    expect(screen.getByTestId("product-tile").style.background).toContain("linear-gradient");
  });

  it("shows the level eyebrow and the stock line, flagging low and sold-out stock", () => {
    const base = { id: "b1", type: "book" as const, name: "Buku Sakti", price: 159000, stages: ["SMA" as const], grade_min: 10, grade_max: 12 };
    const { rerender } = render(<ProductCard product={{ ...base, stock: 42 }} />);
    expect(screen.getByText("SMA · Kelas 10–12")).toBeTruthy();
    expect(screen.getByText("Stok 42")).toBeTruthy();
    rerender(<ProductCard product={{ ...base, stock: 3 }} />);
    expect(screen.getByText("Sisa 3")).toBeTruthy();
    rerender(<ProductCard product={{ ...base, stock: 0 }} />);
    expect(screen.getByText("Stok habis")).toBeTruthy();
  });

  it("shows the type badge, name and price, never the description", () => {
    render(
      <ProductCard
        product={{
          id: "book-1",
          type: "book",
          name: "Kumpulan Soal KoSSMI Fisika",
          description: "Deskripsi panjang yang tidak boleh muncul di kartu.",
          price: 20000,
        }}
      />,
    );

    expect(screen.getByText("Buku")).toBeTruthy();
    expect(screen.getByText("Kumpulan Soal KoSSMI Fisika")).toBeTruthy();
    expect(screen.getByText("Rp20.000")).toBeTruthy();
    expect(screen.queryByText(/Deskripsi panjang/)).toBeNull();
  });

  it("is lazy by default and eager with high fetch priority when priority is set", () => {
    const product = { id: "b", type: "book" as const, name: "Buku A", price: 1000, image_url: "https://cdn.example.com/a.png" };
    const { rerender } = render(<ProductCard product={product} />);
    let img = screen.getByAltText("Buku A");
    expect(img).toHaveAttribute("loading", "lazy");
    expect(img).not.toHaveAttribute("fetchpriority");
    rerender(<ProductCard product={product} priority />);
    img = screen.getByAltText("Buku A");
    expect(img).toHaveAttribute("loading", "eager");
    expect(img).toHaveAttribute("fetchpriority", "high");
  });

  it("shows rating and sold only when they pass their thresholds", () => {
    const base = { id: "x", type: "book" as const, name: "Buku", price: 1000 };
    const { rerender } = render(<ProductCard product={{ ...base, rating_count: 3, rating_avg: 4.8, sold_count: 120 }} />);
    expect(screen.getByText("★ 4,8 · Terjual 120")).toBeInTheDocument();

    rerender(<ProductCard product={{ ...base, rating_count: 0, rating_avg: 0, sold_count: 9 }} />);
    expect(screen.queryByText(/★|Terjual/)).toBeNull();

    rerender(<ProductCard product={{ ...base, sold_count: 2500 }} />);
    expect(screen.getByText("Terjual 2,5 rb")).toBeInTheDocument();
  });
});
