import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ShippingEstimate } from "./ShippingEstimate";

const state = vi.hoisted(() => ({
  mutate: vi.fn(),
  reset: vi.fn(),
  data: undefined as { courier: string; service: string; estimated_days: number; price: number }[] | undefined,
  isError: false,
  isPending: false,
}));

vi.mock("@/lib/hooks/shipping", () => ({
  useShippingQuote: () => ({ mutate: state.mutate, reset: state.reset, data: state.data, isError: state.isError, isPending: state.isPending }),
}));

beforeEach(() => {
  state.mutate.mockReset();
  state.reset.mockReset();
  state.data = undefined;
  state.isError = false;
  state.isPending = false;
});

async function open() {
  await userEvent.click(screen.getByRole("button", { name: /dikirim ke alamat anda/i }));
}

describe("ShippingEstimate", () => {
  it("quotes the postal code with the weight times the quantity", async () => {
    render(<ShippingEstimate weightGrams={300} qty={2} />);
    await open();

    expect(screen.getByText("Berat 600 g")).toBeInTheDocument();
    const go = screen.getByRole("button", { name: "Cek" });
    expect(go).toBeDisabled();

    await userEvent.type(screen.getByLabelText(/kode pos tujuan/i), "40115abc");
    expect(screen.getByLabelText(/kode pos tujuan/i)).toHaveValue("40115");
    await userEvent.click(go);

    expect(state.mutate).toHaveBeenCalledWith({ destination_postal_code: "40115", weight_grams: 600 });
  });

  it("lists the couriers cheapest first with their estimate", async () => {
    state.data = [
      { courier: "JNE", service: "REG", estimated_days: 3, price: 18000 },
      { courier: "SiCepat", service: "BEST", estimated_days: 0, price: 12000 },
    ];
    render(<ShippingEstimate weightGrams={300} qty={1} />);
    await open();

    const items = screen.getAllByRole("listitem");
    expect(items[0]).toHaveTextContent("SiCepat BEST");
    expect(items[0]).toHaveTextContent("Rp12.000");
    expect(items[0]).not.toHaveTextContent("Estimasi");
    expect(items[1]).toHaveTextContent("JNE REG");
    expect(items[1]).toHaveTextContent("Estimasi 3 hari");
  });

  it("shows the route animation while quoting and the fastest estimate once rates arrive", async () => {
    state.isPending = true;
    const { rerender } = render(<ShippingEstimate weightGrams={300} qty={1} />);
    await open();
    expect(screen.getByRole("status")).toHaveTextContent(/mencari kurir/i);

    state.isPending = false;
    state.data = [
      { courier: "JNE", service: "REG", estimated_days: 3, price: 18000 },
      { courier: "SiCepat", service: "BEST", estimated_days: 2, price: 22000 },
    ];
    rerender(<ShippingEstimate weightGrams={300} qty={1} />);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.getByText("Tiba paling cepat 2 hari")).toBeInTheDocument();
  });

  it("clears the quote when the quantity (and so the weight) changes", () => {
    const { rerender } = render(<ShippingEstimate weightGrams={300} qty={1} />);
    state.reset.mockClear();
    rerender(<ShippingEstimate weightGrams={300} qty={2} />);
    expect(state.reset).toHaveBeenCalledTimes(1);
  });

  it("says shipping is calculated at checkout when the weight is unknown and offers no form", async () => {
    render(<ShippingEstimate qty={1} />);
    await open();

    expect(screen.getByText(/dihitung saat checkout sesuai alamat/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/kode pos tujuan/i)).not.toBeInTheDocument();
  });

  it("falls back to the checkout note when the quote fails", async () => {
    state.isError = true;
    render(<ShippingEstimate weightGrams={300} qty={1} />);
    await open();

    expect(screen.getByRole("alert")).toHaveTextContent(/belum bisa dihitung/i);
  });
});
