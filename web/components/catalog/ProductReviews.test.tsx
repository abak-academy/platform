import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ProductReviews } from "./ProductReviews";
import { ApiError } from "@/lib/api";

const h = vi.hoisted(() => ({
  token: "t" as string | null,
  list: {} as Record<string, unknown>,
  mine: undefined as unknown,
  mutate: vi.fn(),
  fetchNextPage: vi.fn(),
  toastSuccess: vi.fn(),
}));

vi.mock("sonner", () => ({ toast: { success: h.toastSuccess } }));
vi.mock("@/stores/auth", () => ({
  useAuthStore: (sel: (s: { token: string | null }) => unknown) => sel({ token: h.token }),
}));
vi.mock("@/lib/hooks/product-reviews", () => ({
  useProductReviews: () => h.list,
  useMyReview: () => ({ data: h.mine }),
  useSaveMyReview: () => ({ mutate: h.mutate, isPending: false }),
}));

const summary = { avg: 4.5, count: 2, distribution: [0, 0, 0, 1, 1] };
const review = (id: string, name: string) => ({ id, rating: 5, comment: `komentar ${name}`, reviewer: name, created_at: "2026-03-05T00:00:00Z" });

beforeEach(() => {
  h.token = "t";
  h.mine = { can_review: false, review: null };
  h.mutate.mockReset();
  h.toastSuccess.mockReset();
  h.list = {
    isSuccess: true,
    hasNextPage: false,
    isFetchingNextPage: false,
    fetchNextPage: h.fetchNextPage,
    data: { pages: [{ summary, reviews: [review("1", "Budi S."), review("2", "Sari A.")], total: 2 }] },
  };
});

describe("ProductReviews", () => {
  it("renders summary, distribution and the list", () => {
    render(<ProductReviews productId="p1" />);
    expect(screen.getByText("4,5")).toBeInTheDocument();
    expect(screen.getByText("(2 ulasan)")).toBeInTheDocument();
    expect(screen.getByText("5 bintang")).toBeInTheDocument();
    expect(screen.getByText("Budi S.")).toBeInTheDocument();
    expect(screen.getByText("komentar Sari A.")).toBeInTheDocument();
    expect(screen.getAllByText("5 Maret 2026")).toHaveLength(2);
  });

  it("shows the empty state", () => {
    h.list = { ...h.list, data: { pages: [{ summary: { avg: 0, count: 0, distribution: [0, 0, 0, 0, 0] }, reviews: [], total: 0 }] } };
    render(<ProductReviews productId="p1" />);
    expect(screen.getByText("Belum ada ulasan untuk produk ini.")).toBeInTheDocument();
  });

  it("loads more", async () => {
    h.list = { ...h.list, hasNextPage: true };
    render(<ProductReviews productId="p1" />);
    await userEvent.click(screen.getByRole("button", { name: "Muat lebih banyak" }));
    expect(h.fetchNextPage).toHaveBeenCalled();
  });

  it("sends guests to login with the return path", () => {
    h.token = null;
    render(<ProductReviews productId="p1" />);
    expect(screen.getByRole("link", { name: "Masuk untuk menulis ulasan" })).toHaveAttribute("href", "/login?next=%2Fcatalog%2Fp1");
  });

  it("tells non-buyers only buyers can review", () => {
    render(<ProductReviews productId="p1" />);
    expect(screen.getByText(/Hanya pembeli yang sudah membayar/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Kirim ulasan" })).toBeNull();
  });

  it("lets a buyer submit rating and comment", async () => {
    h.mine = { can_review: true, review: null };
    render(<ProductReviews productId="p1" />);
    await userEvent.click(screen.getByRole("button", { name: "Kirim ulasan" }));
    expect(screen.getByText("Pilih rating dulu.")).toBeInTheDocument();
    expect(h.mutate).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("radio", { name: "4 bintang" }));
    await userEvent.type(screen.getByLabelText(/Ulasan Anda/), "mantap");
    await userEvent.click(screen.getByRole("button", { name: "Kirim ulasan" }));
    expect(h.mutate).toHaveBeenCalledWith({ rating: 4, comment: "mantap" }, expect.anything());

    h.mutate.mock.calls[0][1].onSuccess();
    expect(h.toastSuccess).toHaveBeenCalledWith("Ulasan tersimpan");
  });

  it("pre-fills an existing review, notes moderation and maps review_not_purchased", async () => {
    h.mine = { can_review: true, review: { id: "r", rating: 2, comment: "biasa", status: "hidden", created_at: "", updated_at: "u" } };
    render(<ProductReviews productId="p1" />);
    expect(screen.getByText(/sedang dalam moderasi/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Ulasan Anda/)).toHaveValue("biasa");
    expect(screen.getByRole("radio", { name: "2 bintang" })).toBeChecked();
    await userEvent.click(screen.getByRole("button", { name: "Perbarui ulasan" }));
    expect(h.mutate).toHaveBeenCalledWith({ rating: 2, comment: "biasa" }, expect.anything());

    const { act } = await import("@testing-library/react");
    act(() => h.mutate.mock.calls[0][1].onError(new ApiError("review_not_purchased", "x", 403)));
    expect(screen.getByRole("alert")).toHaveTextContent(/Hanya pembeli/);
  });
});
