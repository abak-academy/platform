import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import CartPage from "./page";
import { ApiError } from "@/lib/api";
import type { Order, OrderItem } from "@/lib/types";

// Mock next/navigation
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/cart",
}));

// Mock the hooks
vi.mock("@/lib/hooks/orders", () => ({
  useCart: vi.fn(),
  useRemoveCartItem: vi.fn(),
  useUpdateCartItemQty: vi.fn(),
  useValidatePromo: vi.fn(),
  useShippingRates: vi.fn(),
  usePatchCart: vi.fn(),
  useActivePromoCodes: vi.fn(),
  useCheckout: vi.fn(() => ({
    mutate: vi.fn(),
    isPending: false,
    isError: false,
    data: undefined,
  })),
}));

vi.mock("@/lib/hooks/students", () => ({
  useProfile: vi.fn(),
  useUpdateProfile: vi.fn(),
}));

vi.mock("@/lib/hooks/regions", () => ({
  useProvinces: vi.fn(),
  useCitiesByProvince: vi.fn(),
  useDistrictsByCity: vi.fn(),
}));

vi.mock("@/lib/i18n", () => ({
  useTranslation: () => ({
    t: (key: string) => {
      const dict: Record<string, string> = {
        cart_continue: "Continue shopping",
        cart_courier_note_label: "Note for the courier",
        cart_title: "Cart",
        cart_item_count: "{n} items",
        cart_order_summary: "Order Summary",
        cart_subtotal: "Subtotal",
        cart_discount: "Discount",
        cart_total: "Total",
        cart_secure_payment: "Secure payment",
        cart_empty_title: "Cart is empty",
        cart_empty_desc: "Browse and add items",
        cart_view_catalog: "View Catalog",
        cart_load_failed: "Failed to load cart",
        cart_promo_invalid: "Promo invalid",
        retry: "Retry",
        cart_shipping_title: "Shipping Address",
        cart_check_shipping_cost: "Check shipping cost",
        cart_address_save: "Save address",
        cart_address_set_primary: "Make this my primary address",
        cart_address_primary_badge: "Primary",
        cart_shipping_form_error: "Please fill in all required fields",
        order_shipping: "Shipping Cost",
        select_province: "Select Province",
        select_city: "Select City",
        select_district: "Select District",
        students_field_provinsi: "Province",
        students_field_kota: "City",
        students_field_kecamatan: "District",
        students_field_kode_pos: "Postal Code",
        students_field_kode_pos_placeholder: "E.g., 40123",
        cart_shipping_options: "Shipping Options",
        cart_shipping_error: "Unable to calculate",
        cart_shipping_route_unserved: "Alamat tujuan belum terjangkau kurir. Periksa kode pos atau coba alamat lain.",
        cart_shipping_temporarily_unavailable: "Layanan cek ongkir sedang gangguan. Coba lagi beberapa saat.",
        cart_shipping_unavailable: "Pengiriman belum tersedia, hubungi admin.",
        update: "Update",
        checkout_process: "Process",
        payment_pay: "Bayar",
        cart_address_change: "Change address",
        promo_sheet_trigger: "Use a promo",
        promo_sheet_trigger_count: "{n} ready",
        promo_sheet_title: "Promos",
        promo_sheet_manual_label: "Have a promo code?",
        promo_sheet_use: "Use",
        promo_sheet_applied: "Applied",
        promo_sheet_eligible: "Ready to use",
        promo_sheet_ineligible: "Not eligible yet",
        promo_sheet_empty: "No promos for this cart yet.",
        promo_off: "Off",
        promo_no_minimum: "No minimum spend",
        promo_min_spend: "Min. spend {v}",
        promo_shortfall: "Add {v} more to use this promo",
        promo_applied_saving: "You save {v}",
        promo_change: "Change",
        promo_remove: "Remove promo",
        cart_pay_amount: "Bayar {v}",
        cart_promo_placeholder: "Masukkan kode promo",
        cart_promo_apply: "Pakai",
        cart_promo_available: "Available promos",
        cart_promo_see_all: "See all",
        cart_shipping_address_changed: "Shipping selection cleared because the address changed",
        cart_complete_profile_title: "Complete Your Profile to Checkout",
        cart_complete_profile_subtitle: "Required to register for exam products",
        cart_complete_profile_warning: "Your profile is incomplete",
        cart_complete_profile_email_hint: "Editable because it was never set before",
        cart_complete_profile_required_note: "* Required before continuing to payment",
        cart_complete_profile_submit: "Save & Continue Checkout",
        cart_complete_profile_error: "Failed to save data, try again",
        email_locked: "Contact admin to change email",
        full_name: "Full name",
        phone: "Phone",
        email: "Email",
        school: "School",
        grade: "Grade",
        select_grade: "Select grade",
        students_field_dob: "Date of Birth",
      };
      return dict[key] || key;
    },
    lang: "id",
  }),
}));

const auth = vi.hoisted(() => ({ token: "token" as string | null }));

vi.mock("@/stores/auth", () => ({
  useAuthStore: (selector: (s: { token: string | null }) => unknown) => selector({ token: auth.token }),
}));

// Mock sonner for toast notifications
vi.mock("sonner", () => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}));

// Same fake-combobox pattern as app/(student)/profile/page.test.tsx — the
// complete-profile modal reuses the real SchoolPicker, which needs hooks this
// file's @/lib/hooks/students mock does not stub.
vi.mock("@/components/SchoolPicker", () => ({
  SchoolPicker: ({
    id = "school",
    value = "",
    onChange,
  }: {
    id?: string;
    value?: string;
    onChange: (school: { id: string; name: string } | null) => void;
  }) => (
    <button
      type="button"
      id={id}
      role="combobox"
      aria-label="Asal Sekolah"
      onClick={() => onChange(value ? null : { id: "school-1", name: "SMA Test" })}
    >
      {value ? "SMA Test" : "Cari & pilih sekolah"}
    </button>
  ),
}));

import { useCart, useRemoveCartItem, useUpdateCartItemQty, useValidatePromo, useShippingRates, usePatchCart, useActivePromoCodes } from "@/lib/hooks/orders";
import { useProfile, useUpdateProfile } from "@/lib/hooks/students";
import { useGuestCart } from "@/stores/guest-cart";
import { useProvinces, useCitiesByProvince, useDistrictsByCity } from "@/lib/hooks/regions";

const mockUseCart = useCart as ReturnType<typeof vi.fn>;
const mockUseRemoveCartItem = useRemoveCartItem as ReturnType<typeof vi.fn>;
const mockUseUpdateCartItemQty = useUpdateCartItemQty as ReturnType<typeof vi.fn>;
const mockUseValidatePromo = useValidatePromo as ReturnType<typeof vi.fn>;
const mockUseShippingRates = useShippingRates as ReturnType<typeof vi.fn>;
const mockUsePatchCart = usePatchCart as ReturnType<typeof vi.fn>;
const mockUseActivePromoCodes = useActivePromoCodes as ReturnType<typeof vi.fn>;
const mockUseProfile = useProfile as ReturnType<typeof vi.fn>;
const mockUseUpdateProfile = useUpdateProfile as ReturnType<typeof vi.fn>;
const mockUseProvinces = useProvinces as ReturnType<typeof vi.fn>;
const mockUseCitiesByProvince = useCitiesByProvince as ReturnType<typeof vi.fn>;
const mockUseDistrictsByCity = useDistrictsByCity as ReturnType<typeof vi.fn>;

const digitalItem: OrderItem = {
  id: "i1",
  order_id: "o1",
  product_id: "p1",
  product_type: "course",
  name: "Course Item",
  unit_price: 100000,
  qty: 1,
  jumlah: 100000,
  weight_grams: 0,
};

const examItem: OrderItem = {
  id: "i3",
  order_id: "o1",
  product_id: "p3",
  product_type: "exam",
  name: "Exam Item",
  unit_price: 75000,
  qty: 1,
  jumlah: 75000,
  weight_grams: 0,
};

const physicalItem: OrderItem = {
  id: "i2",
  order_id: "o1",
  product_id: "p2",
  product_type: "book",
  name: "Book Item",
  unit_price: 50000,
  qty: 2,
  jumlah: 100000,
  weight_grams: 500,
};

const mockProvinces = [
  { id: "prov1", name: "Jawa Barat", code: "JB" },
];

const mockCities = [
  { id: "city1", name: "Bandung", code: "BD" },
];

const mockDistricts = [
  { id: "dist1", name: "Cibadak", code: "CB" },
];

const mockRates = [
  {
    courier: "jne",
    service: "OKE",
    estimated_days: 2,
    price: 50000,
  },
];

function renderWithQueryClient(component: React.ReactNode) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  return render(
    <QueryClientProvider client={queryClient}>{component}</QueryClientProvider>
  );
}

describe("CartPage guest vs signed-in", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    auth.token = null;
    useGuestCart.getState().clear();
    useGuestCart.getState().add({ id: "c1", type: "course", name: "Kursus Tamu", price: 90000 });
  });

  it("renders the guest cart without touching the server cart hooks", () => {
    renderWithQueryClient(<CartPage />);

    expect(screen.getByRole("link", { name: "gcart_pay" })).toHaveAttribute("href", "/login?next=/cart");
    expect(screen.getByText("Kursus Tamu")).toBeInTheDocument();
    expect(mockUseCart).not.toHaveBeenCalled();
    expect(screen.queryByText("cart_order_summary")).toBeNull();
  });

  it("renders the server cart for a signed-in student", () => {
    auth.token = "token";
    mockUseRemoveCartItem.mockReturnValue({ mutate: vi.fn(), isPending: false });
    mockUseUpdateCartItemQty.mockReturnValue({ mutate: vi.fn(), isPending: false });
    mockUseValidatePromo.mockReturnValue({ mutate: vi.fn(), isPending: false });
    mockUseShippingRates.mockReturnValue({ mutate: vi.fn(), isPending: false, reset: vi.fn() });
    mockUsePatchCart.mockReturnValue({ mutate: vi.fn(), isPending: false });
    mockUseActivePromoCodes.mockReturnValue({ data: [] });
    mockUseProfile.mockReturnValue({ data: undefined });
    mockUseUpdateProfile.mockReturnValue({ mutate: vi.fn() });
    mockUseProvinces.mockReturnValue({ data: [] });
    mockUseCitiesByProvince.mockReturnValue({ data: [] });
    mockUseDistrictsByCity.mockReturnValue({ data: [] });
    mockUseCart.mockReturnValue({ data: { id: "o1", items: [digitalItem], subtotal: 100000 }, isLoading: false, isError: false });

    renderWithQueryClient(<CartPage />);

    expect(mockUseCart).toHaveBeenCalled();
    expect(screen.queryByRole("link", { name: "gcart_pay" })).toBeNull();
    expect(screen.getByText("Course Item")).toBeInTheDocument();
  });
});

describe("CartPage with Shipping", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    auth.token = "token";

    mockUseRemoveCartItem.mockReturnValue({
      mutate: vi.fn(),
      isPending: false,
    });

    mockUseUpdateCartItemQty.mockReturnValue({
      mutate: vi.fn(),
      isPending: false,
    });

    mockUseValidatePromo.mockReturnValue({
      mutate: vi.fn(),
      isPending: false,
      data: undefined,
      isError: false,
    });

    mockUseShippingRates.mockReturnValue({
      mutate: vi.fn(),
      reset: vi.fn(),
      isPending: false,
      data: undefined,
      isError: false,
    });

    mockUsePatchCart.mockReturnValue({
      mutate: vi.fn(),
      isPending: false,
      isError: false,
    });

    mockUseActivePromoCodes.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: false,
    });

    mockUseUpdateProfile.mockReturnValue({
      mutate: vi.fn(),
      isPending: false,
      isError: false,
    });

    mockUseProfile.mockReturnValue({
      data: {
        id: "user1",
        name: "Test User",
        provinsi_id: "prov1",
        kota_id: "city1",
        kecamatan_id: "dist1",
        kode_pos: "40123",
      },
      isLoading: false,
      isError: false,
    });

    mockUseProvinces.mockReturnValue({
      data: mockProvinces,
      isLoading: false,
    });

    mockUseCitiesByProvince.mockReturnValue({
      data: mockCities,
      isLoading: false,
    });

    mockUseDistrictsByCity.mockReturnValue({
      data: mockDistricts,
      isLoading: false,
    });
  });

  it("does not render shipping section for digital-only cart", async () => {
    mockUseCart.mockReturnValue({
      data: {
        id: "o1",
        student_id: "s1",
        status: "cart",
        subtotal: 100000,
        discount: 0,
        shipping_cost: 0,
        total: 100000,
        items: [digitalItem],
      } as Order,
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    });

    renderWithQueryClient(<CartPage />);

    await waitFor(() => {
      expect(screen.queryByText(/Shipping Address/i)).not.toBeInTheDocument();
    });
  });

  it("renders shipping section for cart with book items", async () => {
    mockUseCart.mockReturnValue({
      data: {
        id: "o1",
        student_id: "s1",
        status: "cart",
        subtotal: 200000,
        discount: 0,
        shipping_cost: 0,
        total: 200000,
        items: [digitalItem, physicalItem],
      } as Order,
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    });

    renderWithQueryClient(<CartPage />);

    await waitFor(() => {
      expect(screen.getByText(/Shipping Address/i)).toBeInTheDocument();
    });
  });

  it("shows shipping cost in order summary when shipping_cost > 0", async () => {
    mockUseCart.mockReturnValue({
      data: {
        id: "o1",
        student_id: "s1",
        status: "cart",
        subtotal: 100000,
        discount: 0,
        shipping_cost: 50000,
        total: 150000,
        items: [physicalItem],
        selected_courier: "jne",
      } as Order,
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    });

    renderWithQueryClient(<CartPage />);

    await waitFor(() => {
      // Check that the shipping cost row is present
      expect(screen.getByText("Shipping Cost")).toBeInTheDocument();
    });
  });

  it("calls usePatchCart when courier is selected", async () => {
    const user = userEvent.setup();
    const patchCartMutate = vi.fn();

    mockUseCart.mockReturnValue({
      data: {
        id: "o1",
        student_id: "s1",
        status: "cart",
        subtotal: 100000,
        discount: 0,
        shipping_cost: 0,
        total: 100000,
        items: [physicalItem],
      } as Order,
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    });

    mockUseShippingRates.mockReturnValue({
      mutate: vi.fn(),
      isPending: false,
      data: mockRates,
      isError: false,
    });

    mockUsePatchCart.mockReturnValue({
      mutate: patchCartMutate,
      isPending: false,
      isError: false,
    });

    renderWithQueryClient(<CartPage />);

    // Every rate is listed as a radio card; nothing is chosen on the buyer's behalf.
    await screen.findByRole("radio", { name: /jne/i });

    const jneOption = screen.getByRole("radio", { name: /jne/i });
    await user.click(jneOption);

    await waitFor(() => {
      expect(patchCartMutate).toHaveBeenCalledWith(
        expect.objectContaining({
          orderId: "o1",
          courier: "jne",
          service: "OKE",
          shipping_cost: 50000,
          province_id: "prov1",
          city_id: "city1",
          district_id: "dist1",
          kode_pos: "40123",
        })
      );
    });
  });

  // The note has no column of its own — it rides inside the shipping_address
  // JSONB. If it is not attached to the same PATCH that stores the courier, the
  // buyer types "titip di satpam" and nothing ever reaches the warehouse.
  it("sends the courier note with the chosen rate", async () => {
    const user = userEvent.setup();
    const patchCartMutate = vi.fn();

    mockUseCart.mockReturnValue({
      data: {
        id: "o1",
        student_id: "s1",
        status: "cart",
        subtotal: 100000,
        discount: 0,
        shipping_cost: 0,
        total: 100000,
        items: [physicalItem],
        // The note field sits in the saved-address card, as in the prototype.
        shipping_address: {
          penerima: "Sabian Isaac",
          telepon: "082113092527",
          alamat: "Jl. Kencana Selatan 2 No. 56",
          provinsi_id: "prov1", kota_id: "city1", kecamatan_id: "dist1", kode_pos: "17151",
        },
      } as unknown as Order,
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    });

    mockUseShippingRates.mockReturnValue({
      mutate: vi.fn(),
      isPending: false,
      data: mockRates,
      isError: false,
    });

    mockUsePatchCart.mockReturnValue({
      mutate: patchCartMutate,
      isPending: false,
      isError: false,
    });

    renderWithQueryClient(<CartPage />);

    await waitFor(() => {
      expect(screen.getByLabelText(/note for the courier/i)).toBeInTheDocument();
    });
    await user.type(screen.getByLabelText(/note for the courier/i), "Titip di satpam");

    await user.click(screen.getByRole("radio", { name: /jne/i }));

    await waitFor(() => {
      expect(patchCartMutate).toHaveBeenCalledWith(
        expect.objectContaining({
          courier: "jne",
          shipping_address: expect.objectContaining({ catatan: "Titip di satpam" }),
        })
      );
    });
  });

  // The order used to store only region IDs, so the admin order detail showed a
  // street and a postcode with no city, province or district anywhere.
  it("snapshots the region names onto the order, not just their ids", async () => {
    const user = userEvent.setup();
    const patchCartMutate = vi.fn();

    mockUseCart.mockReturnValue({
      data: {
        id: "o1",
        student_id: "s1",
        status: "cart",
        subtotal: 100000,
        discount: 0,
        shipping_cost: 0,
        total: 100000,
        items: [physicalItem],
      } as Order,
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    });

    mockUseShippingRates.mockReturnValue({
      mutate: vi.fn(),
      isPending: false,
      data: mockRates,
      isError: false,
    });

    mockUsePatchCart.mockReturnValue({
      mutate: patchCartMutate,
      isPending: false,
      isError: false,
    });

    renderWithQueryClient(<CartPage />);

    await screen.findByRole("radio", { name: /jne/i });
    await user.click(screen.getByRole("radio", { name: /jne/i }));

    await waitFor(() => {
      expect(patchCartMutate).toHaveBeenCalledWith(
        expect.objectContaining({
          shipping_address: expect.objectContaining({
            provinsi_id: "prov1",
            provinsi: "Jawa Barat",
            kota: "Bandung",
            kecamatan: "Cibadak",
          }),
        })
      );
    });
  });

  it("disables Save address until province/city/district are all selected", async () => {
    // Profile only has a postal code — province/city/district are unset, as
    // happens for a student who never completed their address profile.
    mockUseProfile.mockReturnValue({
      data: {
        id: "user1",
        name: "Test User",
        provinsi_id: null,
        kota_id: null,
        kecamatan_id: null,
        kode_pos: "40123",
      },
      isLoading: false,
      isError: false,
    });

    mockUseCart.mockReturnValue({
      data: {
        id: "o1",
        student_id: "s1",
        status: "cart",
        subtotal: 100000,
        discount: 0,
        shipping_cost: 0,
        total: 100000,
        items: [physicalItem],
      } as Order,
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    });

    renderWithQueryClient(<CartPage />);

    const saveButton = await screen.findByRole("button", { name: /save address/i });
    expect(saveButton).toBeDisabled();
  });

  it("selecting the second same-carrier service persists that rate, not the first", async () => {
    const user = userEvent.setup();
    const patchCartMutate = vi.fn();

    const twoJneServices = [
      { courier: "jne", service: "REG", estimated_days: 3, price: 15000 },
      { courier: "jne", service: "YES", estimated_days: 1, price: 30000 },
    ];

    mockUseCart.mockReturnValue({
      data: {
        id: "o1",
        student_id: "s1",
        status: "cart",
        subtotal: 100000,
        discount: 0,
        shipping_cost: 0,
        total: 100000,
        items: [physicalItem],
      } as Order,
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    });

    mockUseShippingRates.mockReturnValue({
      mutate: vi.fn(),
      isPending: false,
      data: twoJneServices,
      isError: false,
    });

    mockUsePatchCart.mockReturnValue({
      mutate: patchCartMutate,
      isPending: false,
      isError: false,
    });

    renderWithQueryClient(<CartPage />);


    const options = await screen.findAllByRole("radio", { name: /jne/i });
    expect(options).toHaveLength(2);

    // Address the rows by service rather than position: rates are grouped by
    // delivery speed and sorted by price inside each group, so DOM order no
    // longer follows the order they arrived in.
    const yes = screen.getByRole("radio", { name: /YES/i });
    const reg = screen.getByRole("radio", { name: /REG/i });

    // Selecting YES (30000) must not persist REG (15000).
    await user.click(yes);

    await waitFor(() => {
      expect(patchCartMutate).toHaveBeenCalledWith(
        expect.objectContaining({
          courier: "jne",
          service: "YES",
          shipping_cost: 30000,
        })
      );
    });
    expect(patchCartMutate).not.toHaveBeenCalledWith(
      expect.objectContaining({ service: "REG" })
    );

    // The list stays open; the checked row proves the right same-carrier service stuck.
    await waitFor(() => {
      expect(screen.getByRole("radio", { name: /YES/i })).toHaveAttribute("aria-checked", "true");
    });
    expect(screen.getByRole("radio", { name: /REG/i })).toHaveAttribute("aria-checked", "false");
  });
  // The buyer's profile carries no postal code, so they type that last field by
  // hand — the sequence that produced the white screen on staging.
  function mockProfileWithoutPostalCode() {
    mockUseProfile.mockReturnValue({
      data: {
        id: "user1",
        name: "Budi Test",
        phone: "081200000000",
        alamat_domisili: "Jl. Contoh No. 1",
        provinsi_id: "prov1",
        kota_id: "city1",
        kecamatan_id: "dist1",
        kode_pos: "",
      },
      isLoading: false,
      isError: false,
    });

    mockUseCart.mockReturnValue({
      data: {
        id: "o1",
        student_id: "s1",
        status: "cart",
        subtotal: 100000,
        discount: 0,
        shipping_cost: 8000,
        total: 108000,
        items: [physicalItem],
      } as Order,
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    });
  }

  it("keeps the address form open while the last field is being typed", async () => {
    const user = userEvent.setup();
    mockProfileWithoutPostalCode();

    renderWithQueryClient(<CartPage />);

    const kodePos = await screen.findByLabelText("Postal Code");
    await user.type(kodePos, "1");

    // Every field is now non-empty. The form must not collapse under the buyer
    // mid-edit — only the explicit action closes it.
    expect(screen.getByText("Shipping Address")).toBeInTheDocument();
    expect(kodePos).toHaveValue("1");
  });

  it("reopens the address form from the summary without crashing", async () => {
    const user = userEvent.setup();
    mockProfileWithoutPostalCode();

    renderWithQueryClient(<CartPage />);

    await user.type(await screen.findByLabelText("Postal Code"), "15310");
    // The same action sits in the form and in the courier block; either finishes
    // the address.
    await user.click(screen.getByRole("button", { name: "Save address" }));

    const edit = await screen.findByRole("button", { name: "Change address" });
    await user.click(edit);

    // Remounting the form over the address it had itself emitted used to close a
    // parent/child effect loop and throw "Maximum update depth exceeded".
    expect(await screen.findByText("Shipping Address")).toBeInTheDocument();
    expect(screen.getByLabelText("Postal Code")).toHaveValue("15310");
  });

  it("saves the address onto the order when the buyer saves, before any courier is picked", async () => {
    const user = userEvent.setup();
    const patchCartMutate = vi.fn();
    mockProfileWithoutPostalCode();
    mockUsePatchCart.mockReturnValue({ mutate: patchCartMutate, isPending: false, isError: false });

    renderWithQueryClient(<CartPage />);

    await user.type(await screen.findByLabelText("Postal Code"), "15310");
    await user.click(screen.getByRole("button", { name: "Save address" }));

    // Without this the address only reached the order as a passenger on the
    // courier choice, so abandoning the cart first threw it away.
    await waitFor(() => {
      expect(patchCartMutate).toHaveBeenCalledWith(
        expect.objectContaining({
          shipping_address: expect.objectContaining({ kode_pos: "15310", penerima: "Budi Test" }),
        })
      );
    });
    expect(patchCartMutate.mock.calls[0][0].courier).toBeUndefined();
  });

  it("writes the address to the profile only when the buyer asks for it", async () => {
    const user = userEvent.setup();
    const updateProfileMutate = vi.fn();
    mockProfileWithoutPostalCode();
    mockUseUpdateProfile.mockReturnValue({ mutate: updateProfileMutate, isPending: false, isError: false });

    renderWithQueryClient(<CartPage />);
    await user.type(await screen.findByLabelText("Postal Code"), "15310");

    // The profile has no postal code, so the box defaults on.
    const primary = screen.getByRole("checkbox", { name: /primary address/i });
    expect(primary).toBeChecked();

    await user.click(primary);
    await user.click(screen.getByRole("button", { name: "Save address" }));
    expect(updateProfileMutate).not.toHaveBeenCalled();

    // Reopening offers again — the profile still has no address to lose, so the
    // box comes back ticked rather than remembering a decision about a profile
    // state that has not changed.
    await user.click(screen.getByRole("button", { name: "Change address" }));
    expect(screen.getByRole("checkbox", { name: /primary address/i })).toBeChecked();
    await user.click(screen.getByRole("button", { name: "Save address" }));

    await waitFor(() => {
      expect(updateProfileMutate).toHaveBeenCalledWith(
        expect.objectContaining({ kode_pos: "15310", address: "Jl. Contoh No. 1" })
      );
    });
  });

  // The phone reached the order's shipping_address but was omitted from the
  // profile payload, so ticking "make this my primary address" saved every
  // field except the phone — silently, because nothing errored.
  it("carries the phone number to the profile, not only to the order", async () => {
    const user = userEvent.setup();
    const updateProfileMutate = vi.fn();
    mockProfileWithoutPostalCode();
    mockUseUpdateProfile.mockReturnValue({ mutate: updateProfileMutate, isPending: false, isError: false });

    renderWithQueryClient(<CartPage />);
    await user.type(await screen.findByLabelText("Postal Code"), "15310");

    expect(screen.getByRole("checkbox", { name: /primary address/i })).toBeChecked();
    await user.click(screen.getByRole("button", { name: "Save address" }));

    await waitFor(() => {
      expect(updateProfileMutate).toHaveBeenCalledWith(
        expect.objectContaining({ phone: "081200000000" })
      );
    });
  });

  it("leaves the primary box unticked when the profile already holds an address", async () => {
    const user = userEvent.setup();
    mockUseCart.mockReturnValue({
      data: {
        id: "o1", student_id: "s1", status: "cart", subtotal: 100000,
        discount: 0, shipping_cost: 0, total: 100000, items: [physicalItem],
      } as Order,
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    });

    // A full profile address is one the buyer set deliberately; a single order
    // shipped elsewhere must not silently replace it.
    mockUseProfile.mockReturnValue({
      data: {
        id: "user1", name: "Budi Test", phone: "081200000000",
        alamat_domisili: "Jl. Contoh No. 1",
        provinsi_id: "prov1", kota_id: "city1", kecamatan_id: "dist1", kode_pos: "40123",
      },
      isLoading: false,
      isError: false,
    });

    renderWithQueryClient(<CartPage />);

    // The profile address is complete, so the page opens on the summary and the
    // buyer has to ask for the form before the box exists at all.
    await user.click(await screen.findByRole("button", { name: "Change address" }));

    await waitFor(() => {
      expect(screen.getByRole("checkbox", { name: /primary address/i })).not.toBeChecked();
    });
  });

  // 1a: an address already on file — on this order or on the profile — is not a
  // form to fill in again.
  it("opens on the address summary, not the form, when a complete address is already on file", async () => {
    mockUseCart.mockReturnValue({
      data: {
        id: "o1", student_id: "s1", status: "cart", subtotal: 100000,
        discount: 0, shipping_cost: 0, total: 100000, items: [physicalItem],
      } as Order,
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    });

    mockUseProfile.mockReturnValue({
      data: {
        id: "user1", name: "Budi Test", phone: "081200000000",
        alamat_domisili: "Jl. Contoh No. 1",
        provinsi_id: "prov1", kota_id: "city1", kecamatan_id: "dist1", kode_pos: "40123",
      },
      isLoading: false,
      isError: false,
    });

    renderWithQueryClient(<CartPage />);

    expect(await screen.findByRole("button", { name: "Change address" })).toBeInTheDocument();
    expect(screen.queryByLabelText("Postal Code")).toBeNull();
    expect(screen.queryByRole("button", { name: "Save address" })).toBeNull();
  });

  // The order's own address is the one this delivery was aimed at, so it wins
  // over whatever the profile happens to hold.
  it("prefers the order's saved address over the profile's", async () => {
    mockUseCart.mockReturnValue({
      data: {
        id: "o1", student_id: "s1", status: "cart", subtotal: 100000,
        discount: 0, shipping_cost: 0, total: 100000, items: [physicalItem],
        shipping_address: {
          penerima: "Sabian Isaac",
          telepon: "082113092527",
          alamat: "Jl. Kencana Selatan 2 No. 56",
          provinsi_id: "prov1", kota_id: "city1", kecamatan_id: "dist1", kode_pos: "17151",
        },
      } as unknown as Order,
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    });

    mockUseProfile.mockReturnValue({
      data: {
        id: "user1", name: "Budi Test", phone: "081200000000",
        alamat_domisili: "Jl. Contoh No. 1",
        provinsi_id: "prov1", kota_id: "city1", kecamatan_id: "dist1", kode_pos: "40123",
      },
      isLoading: false,
      isError: false,
    });

    renderWithQueryClient(<CartPage />);

    expect(await screen.findByText("Sabian Isaac")).toBeInTheDocument();
    expect(screen.queryByText(/Jl. Contoh No. 1/)).toBeNull();
  });

  // 1b: saving an address and pricing the delivery are two different costs on
  // two different buttons. Save must not reach the courier API.
  it("does not fetch shipping rates when the address is saved", async () => {
    const user = userEvent.setup();
    const shippingRatesMutate = vi.fn();
    mockProfileWithoutPostalCode();
    mockUseShippingRates.mockReturnValue({
      mutate: shippingRatesMutate,
      reset: vi.fn(),
      isPending: false,
      isError: false,
      data: undefined,
    });

    renderWithQueryClient(<CartPage />);

    await user.type(await screen.findByLabelText("Postal Code"), "15310");
    await user.click(screen.getByRole("button", { name: "Save address" }));

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Change address" })).toBeInTheDocument();
    });
    expect(shippingRatesMutate).not.toHaveBeenCalled();

    // The dedicated control is what calls the courier.
    await user.click(screen.getByRole("button", { name: "Check shipping cost" }));
    await waitFor(() => {
      expect(shippingRatesMutate).toHaveBeenCalledWith(
        expect.objectContaining({ destination_postal_code: "15310" })
      );
    });
  });

  it("marks the summary as the primary address only when it matches the profile", async () => {
    const user = userEvent.setup();
    mockProfileWithoutPostalCode();

    renderWithQueryClient(<CartPage />);

    // The profile carries no postal code, so "15310" makes this address differ
    // from the saved one.
    await user.type(await screen.findByLabelText("Postal Code"), "15310");
    await user.click(screen.getByRole("button", { name: "Save address" }));

    expect(await screen.findByRole("button", { name: "Change address" })).toBeInTheDocument();
    expect(screen.queryByText("Primary")).toBeNull();
  });

  it("marks the summary as primary when the address is the profile's own", async () => {
    mockUseCart.mockReturnValue({
      data: {
        id: "o1", student_id: "s1", status: "cart", subtotal: 100000,
        discount: 0, shipping_cost: 0, total: 100000, items: [physicalItem],
      } as Order,
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    });

    mockUseProfile.mockReturnValue({
      data: {
        id: "user1", name: "Budi Test", phone: "081200000000",
        alamat_domisili: "Jl. Contoh No. 1",
        provinsi_id: "prov1", kota_id: "city1", kecamatan_id: "dist1", kode_pos: "40123",
      },
      isLoading: false,
      isError: false,
    });

    renderWithQueryClient(<CartPage />);

    // Seeded straight from the profile, so the badge is there without a save.
    expect(await screen.findByText("Primary")).toBeInTheDocument();
  });

  // B-1 frontend (FR-5..FR-7): the promo apply/clear patch is dedicated and
  // separate from the address/courier patches, and the displayed discount is
  // always the server's, never an optimistic client value.
  describe("promo apply/clear", () => {
    // The code field and the first usable codes sit inline (prototype `.promo`);
    // the full list, locked offers included, lives behind "See all".
    const openPromoSheet = async (user: ReturnType<typeof userEvent.setup>) => {
      await user.click(await screen.findByRole("button", { name: /See all/ }));
    };

    const digitalOnlyCart = (overrides: Partial<Order> = {}): Order =>
      ({
        id: "o1",
        student_id: "s1",
        status: "cart",
        subtotal: 100000,
        discount: 0,
        shipping_cost: 0,
        total: 100000,
        items: [digitalItem],
        ...overrides,
      }) as Order;

    it('pressing "Pakai" with a valid code issues a PATCH whose body contains promo_code', async () => {
      const user = userEvent.setup();
      const patchCartMutate = vi.fn();

      mockUseCart.mockReturnValue({ data: digitalOnlyCart(), isLoading: false, isError: false, refetch: vi.fn() });
      mockUseValidatePromo.mockReturnValue({
        mutate: vi.fn((_input, options) => {
          options?.onSuccess?.({ code: "HEMAT10", discount: 10000, final_total: 90000 });
        }),
        isPending: false,
        data: undefined,
        isError: false,
      });
      mockUsePatchCart.mockReturnValue({ mutate: patchCartMutate, isPending: false, isError: false });

      renderWithQueryClient(<CartPage />);

      await user.type(screen.getByPlaceholderText("Masukkan kode promo"), "HEMAT10");
      await user.click(screen.getByRole("button", { name: "Pakai" }));

      await waitFor(() => {
        expect(patchCartMutate).toHaveBeenCalled();
      });
      const [body] = patchCartMutate.mock.calls[0];
      expect(body).toHaveProperty("promo_code", "HEMAT10");
    });

    it("a courier selection issues a PATCH whose body does not contain the promo_code key at all", async () => {
      const user = userEvent.setup();
      const patchCartMutate = vi.fn();

      mockUseCart.mockReturnValue({
        data: { ...digitalOnlyCart(), items: [physicalItem], promo_code_id: "promo-1", discount: 10000 },
        isLoading: false,
        isError: false,
        refetch: vi.fn(),
      });
      mockUseShippingRates.mockReturnValue({ mutate: vi.fn(), isPending: false, data: mockRates, isError: false });
      mockUsePatchCart.mockReturnValue({ mutate: patchCartMutate, isPending: false, isError: false });

      renderWithQueryClient(<CartPage />);

      await screen.findAllByRole("radio", { name: /jne/i });
      await user.click(screen.getByRole("radio", { name: /jne/i }));

      await waitFor(() => {
        expect(patchCartMutate).toHaveBeenCalledWith(expect.objectContaining({ courier: "jne" }));
      });
      const [body] = patchCartMutate.mock.calls[0];
      expect(body).not.toHaveProperty("promo_code");
    });

    it('the clear action issues promo_code: ""', async () => {
      const user = userEvent.setup();
      const patchCartMutate = vi.fn();

      mockUseCart.mockReturnValue({
        data: digitalOnlyCart({ promo_code_id: "promo-1", discount: 10000, total: 90000 }),
        isLoading: false,
        isError: false,
        refetch: vi.fn(),
      });
      mockUsePatchCart.mockReturnValue({ mutate: patchCartMutate, isPending: false, isError: false });

      renderWithQueryClient(<CartPage />);

      // Applied state is read off the order, so the summary row offers the
      // removal directly — no sheet to open first.
      await user.click(await screen.findByRole("button", { name: "Remove promo" }));

      await waitFor(() => {
        expect(patchCartMutate).toHaveBeenCalledWith(expect.objectContaining({ promo_code: "" }));
      });
    });

    it("a rejected promo leaves the displayed discount at the server's value and shows the error, never an optimistic value", async () => {
      const user = userEvent.setup();

      mockUseCart.mockReturnValue({ data: digitalOnlyCart(), isLoading: false, isError: false, refetch: vi.fn() });
      mockUseValidatePromo.mockReturnValue({
        mutate: vi.fn((_input, options) => {
          options?.onError?.(new Error("invalid promo"));
        }),
        isPending: false,
        data: undefined,
        isError: false,
      });
      mockUsePatchCart.mockReturnValue({ mutate: vi.fn(), isPending: false, isError: false });

      renderWithQueryClient(<CartPage />);

      await user.type(screen.getByPlaceholderText("Masukkan kode promo"), "EXPIRED");
      await user.click(screen.getByRole("button", { name: "Pakai" }));

      await waitFor(() => {
        expect(screen.getByText("Promo invalid")).toBeInTheDocument();
      });
      // discount stays at the cart's own value (0) — no optimistic discount row
      // is rendered, and no "Promo diterapkan" badge appears.
      expect(screen.queryByText(/Promo diterapkan/)).not.toBeInTheDocument();
      expect(screen.queryByText("Discount")).not.toBeInTheDocument();
    });

    // FR-14: picking a listed promo must go through the exact same apply
    // path as typing it and pressing "Pakai" — same validate call, same PATCH
    // shape — so a second, divergent apply mechanism would fail this test.
    it("selecting a listed active promo issues the same validate call and PATCH shape as typing + Pakai", async () => {
      const user = userEvent.setup();
      const validatePromoMutate = vi.fn((_input, options) => {
        options?.onSuccess?.({ code: "HEMAT10", discount: 10000, final_total: 90000 });
      });
      const patchCartMutate = vi.fn();

      mockUseCart.mockReturnValue({ data: digitalOnlyCart(), isLoading: false, isError: false, refetch: vi.fn() });
      mockUseValidatePromo.mockReturnValue({
        mutate: validatePromoMutate,
        isPending: false,
        data: undefined,
        isError: false,
      });
      mockUsePatchCart.mockReturnValue({ mutate: patchCartMutate, isPending: false, isError: false });
      mockUseActivePromoCodes.mockReturnValue({
        data: [
          {
            code: "HEMAT10",
            discount_percent: 10,
            discount_amount: null,
            min_order_amount: null,
            max_discount_amount: null,
            expires_at: null,
          },
        ],
        isLoading: false,
        isError: false,
      });

      renderWithQueryClient(<CartPage />);

      // The pill carries the code and applies it in one tap.
      expect(screen.getByText("HEMAT10")).toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: /HEMAT10/ }));

      await waitFor(() => {
        expect(validatePromoMutate).toHaveBeenCalledWith(
          expect.objectContaining({ code: "HEMAT10", orderId: "o1" }),
          expect.anything()
        );
      });
      await waitFor(() => {
        expect(patchCartMutate).toHaveBeenCalled();
      });
      const [body] = patchCartMutate.mock.calls[0];
      expect(body).toHaveProperty("promo_code", "HEMAT10");
      expect(body).toHaveProperty("orderId", "o1");

      // The manual apply path issues the identical shape — proving the listed
      // voucher did not invent a second mechanism.
      patchCartMutate.mockClear();
      validatePromoMutate.mockClear();
      await user.type(screen.getByPlaceholderText("Masukkan kode promo"), "HEMAT10");
      await user.click(screen.getByRole("button", { name: "Pakai" }));

      await waitFor(() => {
        expect(patchCartMutate).toHaveBeenCalled();
      });
      const [manualBody] = patchCartMutate.mock.calls[0];
      expect(manualBody).toEqual(body);
    });

    // A voucher the cart cannot afford yet stays visible with its shortfall
    // spelled out — Shopee shows the offer rather than hiding it — but it
    // carries no control, so there is no way to reach the validate call.
    it("lists a promo below its minimum spend as ineligible, with no way to apply it", async () => {
      const user = userEvent.setup();
      const validatePromoMutate = vi.fn();

      mockUseCart.mockReturnValue({ data: digitalOnlyCart(), isLoading: false, isError: false, refetch: vi.fn() });
      mockUseValidatePromo.mockReturnValue({
        mutate: validatePromoMutate,
        isPending: false,
        data: undefined,
        isError: false,
      });
      mockUsePatchCart.mockReturnValue({ mutate: vi.fn(), isPending: false, isError: false });
      mockUseActivePromoCodes.mockReturnValue({
        data: [
          {
            code: "BIGSPEND",
            discount_percent: null,
            discount_amount: 50000,
            // The cart subtotal is 100000.
            min_order_amount: 250000,
            max_discount_amount: null,
            expires_at: null,
          },
        ],
        isLoading: false,
        isError: false,
      });

      renderWithQueryClient(<CartPage />);

      await openPromoSheet(user);
      expect(screen.getByText("Not eligible yet")).toBeInTheDocument();
      expect(screen.queryByText("Ready to use")).toBeNull();
      expect(screen.getByText("BIGSPEND")).toBeInTheDocument();
      // Rp250.000 minimum against a Rp100.000 cart.
      expect(screen.getByText("Add Rp150.000 more to use this promo")).toBeInTheDocument();

      expect(screen.queryByRole("button", { name: "Use" })).toBeNull();
      expect(validatePromoMutate).not.toHaveBeenCalled();
    });

    // FR-14 is additive: an empty list and a failing list request must both
    // leave the manual "Pakai" path fully functional.
    it("manual promo entry keeps working when the active-promo list is empty", async () => {
      const user = userEvent.setup();
      const patchCartMutate = vi.fn();
      const validatePromoMutate = vi.fn((_input, options) => {
        options?.onSuccess?.({ code: "MANUAL5", discount: 5000, final_total: 95000 });
      });

      mockUseCart.mockReturnValue({ data: digitalOnlyCart(), isLoading: false, isError: false, refetch: vi.fn() });
      mockUseValidatePromo.mockReturnValue({
        mutate: validatePromoMutate,
        isPending: false,
        data: undefined,
        isError: false,
      });
      mockUsePatchCart.mockReturnValue({ mutate: patchCartMutate, isPending: false, isError: false });
      mockUseActivePromoCodes.mockReturnValue({ data: [], isLoading: false, isError: false });

      renderWithQueryClient(<CartPage />);

      expect(screen.queryByRole("button", { name: /See all/ })).toBeNull();
      await user.type(screen.getByPlaceholderText("Masukkan kode promo"), "MANUAL5");
      await user.click(screen.getByRole("button", { name: "Pakai" }));

      await waitFor(() => {
        expect(patchCartMutate).toHaveBeenCalled();
      });
      const [body] = patchCartMutate.mock.calls[0];
      expect(body).toHaveProperty("promo_code", "MANUAL5");
    });

    it("manual promo entry keeps working when the active-promo list request fails", async () => {
      const user = userEvent.setup();
      const patchCartMutate = vi.fn();
      const validatePromoMutate = vi.fn((_input, options) => {
        options?.onSuccess?.({ code: "MANUAL5", discount: 5000, final_total: 95000 });
      });

      mockUseCart.mockReturnValue({ data: digitalOnlyCart(), isLoading: false, isError: false, refetch: vi.fn() });
      mockUseValidatePromo.mockReturnValue({
        mutate: validatePromoMutate,
        isPending: false,
        data: undefined,
        isError: false,
      });
      mockUsePatchCart.mockReturnValue({ mutate: patchCartMutate, isPending: false, isError: false });
      mockUseActivePromoCodes.mockReturnValue({
        data: undefined,
        isLoading: false,
        isError: true,
        error: new Error("network error"),
      });

      renderWithQueryClient(<CartPage />);

      await user.type(screen.getByPlaceholderText("Masukkan kode promo"), "MANUAL5");
      await user.click(screen.getByRole("button", { name: "Pakai" }));

      await waitFor(() => {
        expect(patchCartMutate).toHaveBeenCalled();
      });
      const [body] = patchCartMutate.mock.calls[0];
      expect(body).toHaveProperty("promo_code", "MANUAL5");
    });
  });

  // #97 FR-12/FR-13: the guard has to compare the persisted `shipping_address`
  // snapshot, not `ratedPostalCode` (a useState that is null on every mount, so
  // it silently never ran after a reload), and it has to compare all four
  // destination fields, not just kode_pos.
  describe("stale shipping quote guard (#97)", () => {
    const persistedSnapshot = {
      penerima: "Sabian Isaac",
      telepon: "082113092527",
      alamat: "Jl. Kencana Selatan 2 No. 56",
      provinsi_id: "prov1",
      kota_id: "city1",
      kecamatan_id: "dist1",
      kode_pos: "17151",
    };

    function mockCartWithPersistedAddress() {
      mockUseCart.mockReturnValue({
        data: {
          id: "o1", student_id: "s1", status: "cart", subtotal: 100000,
          discount: 0, shipping_cost: 0, total: 100000, items: [physicalItem],
          shipping_address: persistedSnapshot,
        } as unknown as Order,
        isLoading: false,
        isError: false,
        refetch: vi.fn(),
      });
    }

    // Reproduces the post-reload state: a fresh mount never called
    // handleCheckShipping, so `ratedPostalCode` (if it still existed) would be
    // null — yet a rate list is already present (e.g. quoted moments ago, before
    // the remount). `reset()` has to actually clear `data` on the next render for
    // the test to tell a real reset from a no-op, so this mock is stateful rather
    // than a static mockReturnValue.
    function mockRatesAlreadyPresent() {
      let currentData: typeof mockRates | undefined = mockRates;
      mockUseShippingRates.mockImplementation(() => ({
        mutate: vi.fn(),
        reset: vi.fn(() => {
          currentData = undefined;
        }),
        isPending: false,
        data: currentData,
        isError: false,
      }));
    }

    it("clears the rate list and courier selection on reload when the saved city differs from the persisted snapshot", async () => {
      const user = userEvent.setup();
      mockCartWithPersistedAddress();
      mockRatesAlreadyPresent();
      mockUseCitiesByProvince.mockReturnValue({
        data: [...mockCities, { id: "city2", name: "Semarang", code: "SM" }],
        isLoading: false,
      });

      renderWithQueryClient(<CartPage />);

      await user.click(await screen.findByRole("button", { name: "Change address" }));
      // Selecting a different city resets the district in the form; re-picking
      // the same district leaves exactly one of the four destination fields
      // changed from the persisted snapshot.
      fireEvent.click(screen.getByLabelText("City"));
      fireEvent.click(screen.getByRole("option", { name: "Semarang" }));
      fireEvent.click(screen.getByLabelText("District"));
      fireEvent.click(screen.getByRole("option", { name: "Cibadak" }));
      await user.click(screen.getByRole("button", { name: "Save address" }));

      await waitFor(() => {
        expect(screen.queryByRole("radio", { name: /jne/i })).toBeNull();
      });
      expect(screen.getByText("Check shipping cost")).toBeInTheDocument();
      expect(screen.getByText("Shipping selection cleared because the address changed")).toBeInTheDocument();
    });

    it("clears the rate list and courier selection on reload when only the postal code differs", async () => {
      const user = userEvent.setup();
      mockCartWithPersistedAddress();
      mockRatesAlreadyPresent();

      renderWithQueryClient(<CartPage />);

      await user.click(await screen.findByRole("button", { name: "Change address" }));
      const kodePos = screen.getByLabelText("Postal Code");
      await user.clear(kodePos);
      await user.type(kodePos, "40999");
      await user.click(screen.getByRole("button", { name: "Save address" }));

      await waitFor(() => {
        expect(screen.queryByRole("radio", { name: /jne/i })).toBeNull();
      });
      expect(screen.getByText("Check shipping cost")).toBeInTheDocument();
      expect(screen.getByText("Shipping selection cleared because the address changed")).toBeInTheDocument();
    });

    it("clears the rate list and courier selection on reload when only the province differs", async () => {
      const user = userEvent.setup();
      mockCartWithPersistedAddress();
      mockRatesAlreadyPresent();
      mockUseProvinces.mockReturnValue({
        data: [...mockProvinces, { id: "prov2", name: "Jawa Tengah", code: "JT" }],
        isLoading: false,
      });

      renderWithQueryClient(<CartPage />);

      await user.click(await screen.findByRole("button", { name: "Change address" }));
      // Switching province resets city/district in the form; re-picking the same
      // ones leaves only provinsi_id different from the persisted snapshot.
      fireEvent.click(screen.getByLabelText("Province"));
      fireEvent.click(screen.getByRole("option", { name: "Jawa Tengah" }));
      fireEvent.click(screen.getByLabelText("City"));
      fireEvent.click(screen.getByRole("option", { name: "Bandung" }));
      fireEvent.click(screen.getByLabelText("District"));
      fireEvent.click(screen.getByRole("option", { name: "Cibadak" }));
      await user.click(screen.getByRole("button", { name: "Save address" }));

      await waitFor(() => {
        expect(screen.queryByRole("radio", { name: /jne/i })).toBeNull();
      });
      expect(screen.getByText("Check shipping cost")).toBeInTheDocument();
      expect(screen.getByText("Shipping selection cleared because the address changed")).toBeInTheDocument();
    });

    it("leaves the rate list and courier selection intact when the saved address is unchanged (FR-13)", async () => {
      const user = userEvent.setup();
      mockCartWithPersistedAddress();
      mockRatesAlreadyPresent();

      renderWithQueryClient(<CartPage />);

      await user.click(await screen.findByRole("button", { name: "Change address" }));
      // No field is touched — the form is hydrated straight from the persisted
      // snapshot — so this save is a no-op edit.
      await user.click(screen.getByRole("button", { name: "Save address" }));

      await waitFor(() => {
        expect(screen.getByRole("button", { name: "Change address" })).toBeInTheDocument();
      });
        expect(screen.getByRole("radio", { name: /jne/i })).toBeInTheDocument();
      expect(screen.queryByText("Shipping selection cleared because the address changed")).not.toBeInTheDocument();
    });

    // Review finding: once shown, the notice used to persist through the buyer
    // re-running the shipping check, still claiming a stale clearing after the
    // buyer has already moved on and re-quoted.
    it("clears the shippingClearedNotice once the buyer re-runs the shipping check", async () => {
      const user = userEvent.setup();
      mockCartWithPersistedAddress();
      mockRatesAlreadyPresent();

      renderWithQueryClient(<CartPage />);

      await user.click(await screen.findByRole("button", { name: "Change address" }));
      const kodePos = screen.getByLabelText("Postal Code");
      await user.clear(kodePos);
      await user.type(kodePos, "40999");
      await user.click(screen.getByRole("button", { name: "Save address" }));

      expect(await screen.findByText("Shipping selection cleared because the address changed")).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "Check shipping cost" }));

      expect(screen.queryByText("Shipping selection cleared because the address changed")).not.toBeInTheDocument();
    });

    // Review finding: destinationChanged alone used to drive the notice, even
    // when there was no rate list and no courier selection to clear.
    it.each([
      ["shipping_route_unserved", "Alamat tujuan belum terjangkau kurir. Periksa kode pos atau coba alamat lain."],
      ["shipping_temporarily_unavailable", "Layanan cek ongkir sedang gangguan. Coba lagi beberapa saat."],
      ["shipping_unavailable", "Pengiriman belum tersedia, hubungi admin."],
      ["unexpected_code", "Pengiriman belum tersedia, hubungi admin."],
    ])("explains %s and disables checkout", async (code, message) => {
      mockCartWithPersistedAddress();
      mockUseShippingRates.mockReturnValue({
        mutate: vi.fn(), isPending: false, data: undefined, isError: true,
        error: new ApiError(code, "raw provider text", 503),
      });
      renderWithQueryClient(<CartPage />);
      expect(await screen.findByText(message)).toBeInTheDocument();
      expect(screen.queryByText("raw provider text")).toBeNull();
      expect(screen.getByRole("button", { name: /^Bayar/i })).toBeDisabled();
    });

    it("keeps checkout enabled while no cart mutation is pending", async () => {
      mockCartWithPersistedAddress();
      mockRatesAlreadyPresent();

      renderWithQueryClient(<CartPage />);

      const checkoutButton = await screen.findByRole("button", { name: /^Bayar/i });
      expect(checkoutButton).not.toBeDisabled();
    });

    // The FE closes the address form immediately but was not disabling
    // SnapCheckout while patchCart was still in flight — on a slow connection
    // Save Address and Checkout could overlap.
    it("disables checkout while a cart mutation (patchCart) is pending", async () => {
      mockCartWithPersistedAddress();
      mockRatesAlreadyPresent();
      mockUsePatchCart.mockReturnValue({ mutate: vi.fn(), isPending: true, isError: false });

      renderWithQueryClient(<CartPage />);

      const checkoutButton = await screen.findByRole("button", { name: /^Bayar/i });
      expect(checkoutButton).toBeDisabled();
    });

    it("does not show the shipping-cleared notice when there was no rate list or selection to clear", async () => {
      const user = userEvent.setup();
      mockCartWithPersistedAddress();
      mockUseCitiesByProvince.mockReturnValue({
        data: [...mockCities, { id: "city2", name: "Semarang", code: "SM" }],
        isLoading: false,
      });
      // shippingRates stays at the default beforeEach mock: data undefined and
      // selectedRateKey is never set, so nothing exists client-side to clear.

      renderWithQueryClient(<CartPage />);

      await user.click(await screen.findByRole("button", { name: "Change address" }));
      fireEvent.click(screen.getByLabelText("City"));
      fireEvent.click(screen.getByRole("option", { name: "Semarang" }));
      fireEvent.click(screen.getByLabelText("District"));
      fireEvent.click(screen.getByRole("option", { name: "Cibadak" }));
      await user.click(screen.getByRole("button", { name: "Save address" }));

      await waitFor(() => {
        expect(screen.getByRole("button", { name: "Change address" })).toBeInTheDocument();
      });
      expect(screen.queryByText("Shipping selection cleared because the address changed")).not.toBeInTheDocument();
    });
  });

  describe("referral code field", () => {
    const cartWith = (extra: Partial<Order>) => ({
      data: {
        id: "o1",
        student_id: "s1",
        status: "cart",
        subtotal: 100000,
        discount: 0,
        shipping_cost: 0,
        total: 100000,
        items: [digitalItem],
        ...extra,
      } as Order,
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    });

    it("is hidden when the server says no code could bind this student", async () => {
      mockUseCart.mockReturnValue(cartWith({ affiliate_code_eligible: false }));

      renderWithQueryClient(<CartPage />);

      await waitFor(() => expect(screen.getByText("Course Item")).toBeInTheDocument());
      expect(screen.queryByLabelText("register_referral_label")).not.toBeInTheDocument();
    });

    it("is hidden when the server does not report eligibility at all", async () => {
      mockUseCart.mockReturnValue(cartWith({}));

      renderWithQueryClient(<CartPage />);

      await waitFor(() => expect(screen.getByText("Course Item")).toBeInTheDocument());
      expect(screen.queryByLabelText("register_referral_label")).not.toBeInTheDocument();
    });

    it("starts from the referral cookie when the student is eligible", async () => {
      document.cookie = "aff_ref=BUDI10; path=/";
      mockUseCart.mockReturnValue(cartWith({ affiliate_code_eligible: true }));

      renderWithQueryClient(<CartPage />);

      expect(await screen.findByLabelText("register_referral_label")).toHaveValue("BUDI10");
      document.cookie = "aff_ref=; path=/; max-age=0";
    });

    it("does not read the cookie for an ineligible student", async () => {
      document.cookie = "aff_ref=BUDI10; path=/";
      mockUseCart.mockReturnValue(cartWith({ affiliate_code_eligible: false }));

      renderWithQueryClient(<CartPage />);

      await waitFor(() => expect(screen.getByText("Course Item")).toBeInTheDocument());
      expect(screen.queryByLabelText("register_referral_label")).not.toBeInTheDocument();
      document.cookie = "aff_ref=; path=/; max-age=0";
    });

    it("is shown when the student is eligible", async () => {
      mockUseCart.mockReturnValue(cartWith({ affiliate_code_eligible: true }));

      renderWithQueryClient(<CartPage />);

      expect(await screen.findByLabelText("register_referral_label")).toBeInTheDocument();
    });
  });

  // Diskusi improvement tambahan, item 1: a student self-purchasing an exam
  // product with an incomplete profile must complete it on /cart before
  // checkout — mirrors the backend's hasExam && self-purchase biodata gate.
  describe("complete-profile gate", () => {
    const examCart = {
      id: "o1",
      student_id: "s1",
      status: "cart",
      subtotal: 75000,
      discount: 0,
      shipping_cost: 0,
      total: 75000,
      items: [examItem],
    } as Order;

    const completeProfile = {
      id: "user1",
      name: "Test User",
      email: "student@example.com",
      phone: "081200000000",
      school_id: "school-1",
      grade: 12,
      dob: "2008-01-01",
    };

    it("shows the gate and blocks payment when an exam item is in the cart and the profile is incomplete", async () => {
      mockUseCart.mockReturnValue({ data: examCart, isLoading: false, isError: false, refetch: vi.fn() });
      mockUseProfile.mockReturnValue({
        data: { id: "user1", name: "Test User" },
        isLoading: false,
        isError: false,
      });

      renderWithQueryClient(<CartPage />);

      expect(await screen.findByText("Complete Your Profile to Checkout")).toBeInTheDocument();
      // Radix marks the rest of the page aria-hidden while the dialog is open
      // (good — it's actually inert, not just visually disabled), so this
      // query opts into hidden nodes to still confirm the disabled wiring.
      expect(screen.getByRole("button", { name: /^Bayar/, hidden: true })).toBeDisabled();
    });

    it("does not show the gate once the profile is complete", async () => {
      mockUseCart.mockReturnValue({ data: examCart, isLoading: false, isError: false, refetch: vi.fn() });
      mockUseProfile.mockReturnValue({ data: completeProfile, isLoading: false, isError: false });

      renderWithQueryClient(<CartPage />);

      await waitFor(() => expect(screen.getByText("Exam Item")).toBeInTheDocument());
      expect(screen.queryByText("Complete Your Profile to Checkout")).not.toBeInTheDocument();
    });

    it("does not show the gate for a cart with no exam item, even with an incomplete profile", async () => {
      mockUseCart.mockReturnValue({
        data: { id: "o1", student_id: "s1", status: "cart", subtotal: 100000, discount: 0, shipping_cost: 0, total: 100000, items: [digitalItem] } as Order,
        isLoading: false,
        isError: false,
        refetch: vi.fn(),
      });
      mockUseProfile.mockReturnValue({
        data: { id: "user1", name: "Test User" },
        isLoading: false,
        isError: false,
      });

      renderWithQueryClient(<CartPage />);

      await waitFor(() => expect(screen.getByText("Course Item")).toBeInTheDocument());
      expect(screen.queryByText("Complete Your Profile to Checkout")).not.toBeInTheDocument();
    });

    it("locks email once it is already set, and submits the missing fields filled in by the student", async () => {
      const user = userEvent.setup();
      const mutate = vi.fn();
      mockUseCart.mockReturnValue({ data: examCart, isLoading: false, isError: false, refetch: vi.fn() });
      mockUseProfile.mockReturnValue({
        data: { id: "user1", name: "Test User", email: "already@example.com" },
        isLoading: false,
        isError: false,
      });
      mockUseUpdateProfile.mockReturnValue({ mutate, isPending: false });

      renderWithQueryClient(<CartPage />);

      await screen.findByText("Complete Your Profile to Checkout");
      const emailInput = screen.getByLabelText("Email") as HTMLInputElement;
      expect(emailInput).toBeDisabled();

      await user.type(screen.getByLabelText("Phone"), "081234567890");
      await user.type(screen.getByLabelText("Date of Birth"), "2008-05-01");
      fireEvent.click(screen.getByRole("combobox", { name: "Asal Sekolah" }));

      fireEvent.click(screen.getByLabelText("Grade"));
      fireEvent.click(await screen.findByRole("option", { name: "Grade 12" }));

      const submit = screen.getByRole("button", { name: "Save & Continue Checkout" });
      await waitFor(() => expect(submit).toBeEnabled());
      await user.click(submit);

      expect(mutate).toHaveBeenCalledWith(
        expect.objectContaining({
          phone: "081234567890",
          dob: "2008-05-01",
          grade: 12,
          school_id: "school-1",
        }),
        expect.anything()
      );
      expect(mutate).toHaveBeenCalledWith(
        expect.not.objectContaining({ email: expect.anything() }),
        expect.anything()
      );
    });
  });
});
