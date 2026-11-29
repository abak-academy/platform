import { describe, it, expect, vi, beforeEach, beforeAll } from "vitest";
import { render, screen, waitFor, within, fireEvent, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ExamPackagesPage from "./page";

const push = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
}));

let uiStore = { lang: "id" as "id" | "en" };

let examsState = {
  data: undefined as { data: unknown[]; next_cursor?: string } | undefined,
  isLoading: true,
  isError: false,
  error: null as Error | null,
};

let examsQuery: ((filter?: Record<string, unknown>) => typeof examsState) | undefined;

const useExamsSpy = vi.fn();

const useExamRegistrantDiversitySpy = vi.fn();
let diversityState = {
  data: undefined as { data: unknown[]; next_cursor?: string } | undefined,
  isLoading: false,
  isError: false,
};

const useExamRegistrantDiversitySummarySpy = vi.fn();
let diversitySummaryState = {
  data: undefined as { registration_count: number; province_count: number; city_count: number; school_count: number } | undefined,
  isLoading: false,
  isError: false,
};

vi.mock("@/lib/hooks/admin-exams", () => ({
  useExams: (...args: unknown[]) => {
    useExamsSpy(...args);
    return examsQuery?.(args[0] as Record<string, unknown> | undefined) ?? examsState;
  },
  useCreateExam: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateExam: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useExamRegistrantDiversity: (...args: unknown[]) => {
    useExamRegistrantDiversitySpy(...args);
    return diversityState;
  },
  useExamRegistrantDiversitySummary: (...args: unknown[]) => {
    useExamRegistrantDiversitySummarySpy(...args);
    return diversitySummaryState;
  },
  hasRegistrantDiversityFilter: (filter: Record<string, unknown>) =>
    Boolean(filter.province_id || filter.city_id || filter.school_id || filter.exam_id),
}));

vi.mock("@/lib/hooks/regions", () => ({
  useProvinces: () => ({ data: [{ id: "31", name: "DKI JAKARTA" }] }),
  useCitiesByProvince: () => ({ data: [] }),
}));

vi.mock("@/components/SchoolFilterPicker", () => ({
  SchoolFilterPicker: ({ value, onChange, label, allLabel }: { value: string; onChange: (value: string) => void; label: string; allLabel: string }) => (
    <div>
      <label>{label}</label>
      <select aria-label={label} value={value || ""} onChange={(event) => onChange(event.target.value)}>
        <option value="">{allLabel}</option>
        <option value="sch-1">SMAN 1 Jakarta</option>
      </select>
    </div>
  ),
}));

vi.mock("@/stores/ui", () => ({
  useUIStore: (selector: (s: typeof uiStore) => unknown) => selector(uiStore),
}));

let mockRole: string | undefined = undefined;

vi.mock("@/stores/auth", () => ({
  useAuthStore: (sel: (s: { user: { role?: string } | null }) => unknown) =>
    sel({ user: mockRole ? { role: mockRole } : null }),
}));

const sampleExams = [
  {
    id: "e1",
    title: "UTS Matematika",
    scheduled_at: "2026-07-01T08:00:00Z",
    scheduled_end_at: "2026-07-01T10:00:00Z",
    is_free: false,
    status: "draft",
    format_version: 2,
    navigation_policy: "free",
    timer_mode: "overall",
    duration_minutes: 90,
    requires_checkin: true,
    allow_leaderboard: true,
    randomize: false,
    registration_count: 0,
    section_count: 2,
    question_count: 30,
    session_count: 0,
    sections_duration_minutes: 75,
  },
  {
    id: "e2",
    title: "UAS IPA",
    scheduled_at: "2026-07-15T09:00:00Z",
    is_free: true,
    status: "published",
    format_version: 2,
    navigation_policy: "sequential",
    timer_mode: "per_test",
    duration_minutes: null,
    requires_checkin: false,
    allow_leaderboard: false,
    randomize: true,
    registration_count: 7,
    section_count: 3,
    question_count: 45,
    session_count: 2,
    sections_duration_minutes: 105,
  },
  {
    id: "e3",
    title: "Tryout Lama",
    scheduled_at: null,
    is_free: false,
    status: "published",
    format_version: 1,
    mode: "utbk",
    timer_mode: "overall",
    duration_minutes: 60,
    requires_checkin: false,
    allow_leaderboard: false,
    randomize: false,
    registration_count: 28,
    section_count: 0,
    question_count: 0,
    session_count: 5,
    sections_duration_minutes: null,
  },
];

beforeAll(() => {
  globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
  Element.prototype.hasPointerCapture = vi.fn(() => false);
  Element.prototype.releasePointerCapture = vi.fn();
  Element.prototype.scrollIntoView = vi.fn();
});

const filterExams = [
  { id: "f1", title: "Ujian Lampau", scheduled_at: "2020-01-01T08:00:00Z", scheduled_end_at: "2020-01-01T10:00:00Z", has_published_product: true, registration_count: 3 },
  { id: "f2", title: "Ujian Mendatang", scheduled_at: "2099-01-01T08:00:00Z", has_published_product: false, registration_count: 50 },
  { id: "f3", title: "Ujian Tanpa Jadwal", scheduled_at: null, has_published_product: false, registration_count: 9 },
];

async function pick(field: string, name: string) {
  await userEvent.click(screen.getByRole("combobox", { name: field }));
  await userEvent.click(await screen.findByRole("option", { name }));
}

describe("ExamPackagesPage", () => {
  beforeEach(() => {
    push.mockReset();
    mockRole = undefined;
    useExamsSpy.mockClear();
    examsQuery = undefined;
    useExamRegistrantDiversitySpy.mockClear();
    diversityState = { data: undefined, isLoading: false, isError: false };
    useExamRegistrantDiversitySummarySpy.mockClear();
    diversitySummaryState = { data: undefined, isLoading: false, isError: false };
  });

  it("navigates to the exam detail page when a row is clicked", async () => {
    examsState = {
      data: { data: sampleExams },
      isLoading: false,
      isError: false,
      error: null,
    };

    render(<ExamPackagesPage />);

    await waitFor(() => {
      expect(screen.getByText("UTS Matematika")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText("UTS Matematika"));
    expect(push).toHaveBeenCalledWith("/admin/exam/packages/e1");
  });

  it("renders a five-column table with exam titles and the create button", async () => {
    examsState = { data: { data: sampleExams }, isLoading: false, isError: false, error: null };

    render(<ExamPackagesPage />);

    await waitFor(() => {
      expect(screen.getByText("UTS Matematika")).toBeInTheDocument();
    });

    expect(screen.getByRole("button", { name: /buat ujian/i })).toBeInTheDocument();
    const headers = screen.getAllByRole("columnheader").map((h) => h.textContent);
    expect(headers).toEqual(["Ujian", "Susunan", "Cara pengerjaan", "Waktu pengerjaan", "Jadwal akses"]);
  });

  it("shows composition, delivery, working time and access window for a composable exam", async () => {
    examsState = { data: { data: sampleExams }, isLoading: false, isError: false, error: null };

    render(<ExamPackagesPage />);
    await screen.findByText("UTS Matematika");

    const rows = screen.getAllByRole("row").slice(1);
    expect(rows).toHaveLength(sampleExams.length);

    const overall = rows[0];
    expect(within(overall).getByText("2 section")).toBeInTheDocument();
    expect(within(overall).getByText("30 soal")).toBeInTheDocument();
    expect(within(overall).getByText("Bebas pindah section")).toBeInTheDocument();
    expect(within(overall).getByText("Tampilan soal per section")).toBeInTheDocument();
    expect(within(overall).getByText("90 menit total")).toBeInTheDocument();
    expect(within(overall).getByText("Satu timer seluruh ujian")).toBeInTheDocument();
    expect(within(overall).getByText("1 Jul 2026, 15.00 WIB")).toBeInTheDocument();
    expect(within(overall).getByText("sampai 1 Jul 2026, 17.00 WIB")).toBeInTheDocument();
    expect(within(overall).getByText("0 peserta terdaftar · Belum ada sesi")).toBeInTheDocument();

    const perTest = rows[1];
    expect(within(perTest).getByText("3 section")).toBeInTheDocument();
    expect(within(perTest).getByText("45 soal")).toBeInTheDocument();
    expect(within(perTest).getByText("Section berurutan")).toBeInTheDocument();
    expect(within(perTest).getByText("Per section")).toBeInTheDocument();
    expect(within(perTest).getByText("Total 105 menit dari Test")).toBeInTheDocument();
    expect(within(perTest).getByText("Tanpa batas akhir akses")).toBeInTheDocument();
    expect(within(perTest).getByText("7 peserta terdaftar · 2 sesi sudah dimulai")).toBeInTheDocument();
  });

  it("shows the previous-format label and legacy mode for a format 1 exam", async () => {
    examsState = { data: { data: sampleExams }, isLoading: false, isError: false, error: null };

    render(<ExamPackagesPage />);
    await screen.findByText("Tryout Lama");

    const legacy = screen.getAllByRole("row").slice(1)[2];
    expect(within(legacy).getAllByText("Format sebelumnya").length).toBe(2);
    expect(within(legacy).getByText("Pengaturan mengikuti mode")).toBeInTheDocument();
    expect(within(legacy).getByText("UTBK")).toBeInTheDocument();
    expect(within(legacy).getByText("60 menit")).toBeInTheDocument();
    expect(within(legacy).getByText("Timer ujian")).toBeInTheDocument();
    expect(within(legacy).getByText("Tanpa jadwal akses")).toBeInTheDocument();
    expect(within(legacy).getByText("28 peserta terdaftar")).toBeInTheDocument();
    expect(within(legacy).queryByText(/\d+ soal/)).not.toBeInTheDocument();
  });

  it("shows only the per-section label when section durations are unknown", async () => {
    examsState = {
      data: { data: [{ ...sampleExams[1], id: "e9", title: "Tanpa Section", sections_duration_minutes: null }] },
      isLoading: false,
      isError: false,
      error: null,
    };

    render(<ExamPackagesPage />);
    const row = (await screen.findByText("Tanpa Section")).closest("tr") as HTMLElement;

    const cells = within(row).getAllByRole("cell");
    expect(cells[3]).toHaveTextContent(/^Per section$/);
  });

  it("renders no status badge, no server status filter UI, and the products footnote", async () => {
    examsState = { data: { data: sampleExams }, isLoading: false, isError: false, error: null };

    render(<ExamPackagesPage />);
    await screen.findByText("UTS Matematika");

    expect(screen.queryByRole("combobox", { name: "Status" })).not.toBeInTheDocument();
    for (const row of screen.getAllByRole("row").slice(1)) {
      expect(within(row).queryByText(/^(draft|published)$/)).not.toBeInTheDocument();
    }
    expect(screen.getByText(/dikelola melalui Produk/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Produk" })).toHaveAttribute("href", "/admin/products");
    expect(document.querySelector(".md-card-flush")).not.toBeNull();
  });

  it("navigates to the exam detail page on Enter key press", async () => {
    examsState = {
      data: { data: sampleExams },
      isLoading: false,
      isError: false,
      error: null,
    };

    render(<ExamPackagesPage />);

    await waitFor(() => {
      expect(screen.getByText("UTS Matematika")).toBeInTheDocument();
    });

    const row = screen.getByText("UTS Matematika").closest("tr") as HTMLElement;
    fireEvent.keyDown(row, { key: "Enter" });
    expect(push).toHaveBeenCalledWith("/admin/exam/packages/e1");
  });

  it("hides the create button for admin_school (browse-only access to place bulk orders)", async () => {
    mockRole = "admin_school";
    examsState = {
      data: { data: sampleExams },
      isLoading: false,
      isError: false,
      error: null,
    };

    render(<ExamPackagesPage />);

    await waitFor(() => {
      expect(screen.getByText("UTS Matematika")).toBeInTheDocument();
    });

    expect(screen.queryByRole("button", { name: /buat ujian/i })).not.toBeInTheDocument();
  });

  it("shows skeleton rows while loading", () => {
    examsState = {
      data: undefined,
      isLoading: true,
      isError: false,
      error: null,
    };

    render(<ExamPackagesPage />);

    expect(document.querySelectorAll("[data-slot=skeleton]").length).toBeGreaterThan(0);
  });

  it("surfaces an API error as inline error text", async () => {
    examsState = {
      data: undefined,
      isLoading: false,
      isError: true,
      error: new Error("gagal memuat paket"),
      refetch: vi.fn(),
    } as any;

    render(<ExamPackagesPage />);

    await waitFor(() => {
      expect(screen.getByText(/gagal memuat paket/i)).toBeInTheDocument();
    });
  });

  it("keeps the search input mounted across loading and error", () => {
    examsState = { data: undefined, isLoading: true, isError: false, error: null };
    const { rerender } = render(<ExamPackagesPage />);
    const search = screen.getByRole("searchbox");
    examsState = { data: undefined, isLoading: false, isError: true, error: new Error("gagal") };
    rerender(<ExamPackagesPage />);
    expect(screen.getByRole("searchbox")).toBe(search);
    expect(screen.getByText("gagal")).toBeInTheDocument();
  });

  it("shows empty state when no packages exist", async () => {
    examsState = {
      data: { data: [] },
      isLoading: false,
      isError: false,
      error: null,
    };

    render(<ExamPackagesPage />);

    await waitFor(() => {
      expect(screen.getByText(/belum ada ujian/i)).toBeInTheDocument();
    });
  });

  it("renders registration_count for every card, including a zero count", async () => {
    examsState = {
      data: { data: sampleExams },
      isLoading: false,
      isError: false,
      error: null,
    };

    render(<ExamPackagesPage />);

    await waitFor(() => {
      expect(screen.getByText("UTS Matematika")).toBeInTheDocument();
    });

    const row1 = screen.getByText("UTS Matematika").closest("tr") as HTMLElement;
    expect(within(row1).getByText(/^0 peserta terdaftar/)).toBeInTheDocument();

    const row2 = screen.getByText("UAS IPA").closest("tr") as HTMLElement;
    expect(within(row2).getByText(/^7 peserta terdaftar/)).toBeInTheDocument();
  });

  it("fetches /admin/exams without ever sending a status filter", async () => {
    examsState = { data: { data: sampleExams }, isLoading: false, isError: false, error: null };

    render(<ExamPackagesPage />);
    await screen.findByText("UTS Matematika");

    expect(useExamsSpy).toHaveBeenCalledWith({ cursor: undefined, limit: 20, q: undefined });
    expect(useExamsSpy.mock.calls.every((call) => !("status" in (call[0] ?? {})))).toBe(true);
  });

  it("debounces and trims the search box before it reaches the request filters", async () => {
    vi.useFakeTimers();
    examsState = {
      data: { data: sampleExams },
      isLoading: false,
      isError: false,
      error: null,
    };

    render(<ExamPackagesPage />);

    await act(async () => {
      await Promise.resolve();
    });
    useExamsSpy.mockClear();

    const search = screen.getByPlaceholderText("Cari ujian…");
    fireEvent.change(search, { target: { value: "  matematika  " } });

    expect(useExamsSpy).not.toHaveBeenCalledWith(
      expect.objectContaining({ q: "matematika" })
    );

    act(() => {
      vi.advanceTimersByTime(300);
    });

    expect(useExamsSpy).toHaveBeenLastCalledWith({
      cursor: undefined,
      limit: 20,
      q: "matematika",
    });

    vi.useRealTimers();
  });

  it("loads next_cursor pages and deduplicates exams by id", async () => {
    const firstPage = {
      data: { data: sampleExams, next_cursor: "cursor-2" },
      isLoading: false,
      isError: false,
      error: null,
    };
    const secondPage = {
      data: { data: [sampleExams[1], { ...sampleExams[0], id: "e4", title: "Tryout TKA" }] },
      isLoading: false,
      isError: false,
      error: null,
    };
    examsQuery = (filter) => filter?.cursor ? secondPage : firstPage;

    render(<ExamPackagesPage />);

    fireEvent.click(await screen.findByRole("button", { name: "Muat lebih" }));

    await waitFor(() => expect(screen.getByText("Tryout TKA")).toBeInTheDocument());
    expect(screen.getAllByRole("row").slice(1)).toHaveLength(4);
    expect(useExamsSpy).toHaveBeenLastCalledWith({
      cursor: "cursor-2",
      limit: 20,
      q: undefined,
    });
  });

  it("resets accumulated pages when the debounced search changes and when it is cleared", async () => {
    const firstPage = {
      data: { data: sampleExams, next_cursor: "cursor-2" },
      isLoading: false,
      isError: false,
      error: null,
    };
    const secondPage = {
      data: { data: [{ ...sampleExams[0], id: "x3", title: "Tryout TKA" }] },
      isLoading: false,
      isError: false,
      error: null,
    };
    const searchPage = {
      data: { data: [{ ...sampleExams[0], id: "q1", title: "Tryout Fisika" }] },
      isLoading: false,
      isError: false,
      error: null,
    };
    examsQuery = (filter) => {
      if (filter?.q === "fisika") return searchPage;
      return filter?.cursor ? secondPage : firstPage;
    };

    render(<ExamPackagesPage />);
    fireEvent.click(await screen.findByRole("button", { name: "Muat lebih" }));
    await waitFor(() => expect(screen.getByText("Tryout TKA")).toBeInTheDocument());

    vi.useFakeTimers();
    fireEvent.change(screen.getByPlaceholderText("Cari ujian…"), { target: { value: "fisika" } });
    await act(async () => vi.advanceTimersByTime(300));
    expect(screen.getByText("Tryout Fisika")).toBeInTheDocument();
    expect(screen.queryByText("Tryout TKA")).not.toBeInTheDocument();
    expect(useExamsSpy).toHaveBeenLastCalledWith({ cursor: undefined, limit: 20, q: "fisika" });

    fireEvent.change(screen.getByPlaceholderText("Cari ujian…"), { target: { value: "" } });
    await act(async () => vi.advanceTimersByTime(300));
    expect(useExamsSpy).toHaveBeenLastCalledWith({ cursor: undefined, limit: 20, q: undefined });
    expect(screen.queryByText("Tryout Fisika")).not.toBeInTheDocument();
    expect(screen.getByText("UTS Matematika")).toBeInTheDocument();

    vi.useRealTimers();
  });
  it("shows the number of exams next to a full-width search, adding + while more pages remain", async () => {
    examsState = { data: { data: sampleExams }, isLoading: false, isError: false, error: null };
    const { unmount } = render(<ExamPackagesPage />);
    expect(await screen.findByText("3 ujian")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Cari ujian…").parentElement).toHaveClass("w-full");
    expect(screen.getByPlaceholderText("Cari ujian…").parentElement).not.toHaveClass("sm:w-64");
    unmount();

    examsState = { data: { data: sampleExams, next_cursor: "c2" }, isLoading: false, isError: false, error: null };
    render(<ExamPackagesPage />);
    expect(await screen.findByText("3+ ujian")).toBeInTheDocument();
  });

  it("offers a clear button only while the search has text, and clearing empties the box", async () => {
    examsState = { data: { data: sampleExams }, isLoading: false, isError: false, error: null };
    render(<ExamPackagesPage />);
    const search = screen.getByPlaceholderText("Cari ujian…");
    expect(screen.queryByRole("button", { name: "Hapus pencarian" })).not.toBeInTheDocument();

    fireEvent.change(search, { target: { value: "ipa" } });
    fireEvent.click(screen.getByRole("button", { name: "Hapus pencarian" }));

    expect(search).toHaveValue("");
    expect(search).toHaveFocus();
    expect(screen.queryByRole("button", { name: "Hapus pencarian" })).not.toBeInTheDocument();
  });

  it("never fetches registrant diversity on mount or on a plain search — only once a province/city/school filter is set", async () => {
    examsState = { data: { data: sampleExams }, isLoading: false, isError: false, error: null };
    render(<ExamPackagesPage />);
    await screen.findByText("UTS Matematika");

    expect(useExamRegistrantDiversitySpy).toHaveBeenCalled();
    // Called every render, but always disabled until a filter is set.
    for (const call of useExamRegistrantDiversitySpy.mock.calls) {
      expect(call[1]).toBe(false);
    }

    fireEvent.click(screen.getByLabelText("Filter Sekolah"));
    fireEvent.change(screen.getByLabelText("Filter Sekolah"), { target: { value: "sch-1" } });

    await waitFor(() => {
      const lastCall = useExamRegistrantDiversitySpy.mock.calls.at(-1);
      expect(lastCall?.[1]).toBe(true);
      expect(lastCall?.[0]).toMatchObject({ school_id: "sch-1" });
    });
  });

  it("renders province/city/school diversity pills only for exams the diversity endpoint returned, once a filter is set", async () => {
    examsState = { data: { data: sampleExams }, isLoading: false, isError: false, error: null };
    diversityState = {
      data: { data: [{ exam_id: "e1", registration_count: 10, province_count: 2, city_count: 3, school_count: 4 }] },
      isLoading: false,
      isError: false,
    };
    render(<ExamPackagesPage />);
    await screen.findByText("UTS Matematika");

    expect(screen.queryByTestId("exam-row-diversity")).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Filter Sekolah"), { target: { value: "sch-1" } });

    const diversityBadges = await screen.findAllByTestId("exam-row-diversity");
    expect(diversityBadges).toHaveLength(1);
    expect(within(diversityBadges[0]).getByText("2 Provinsi")).toBeInTheDocument();
    expect(within(diversityBadges[0]).getByText("3 Kota")).toBeInTheDocument();
    expect(within(diversityBadges[0]).getByText("4 Sekolah")).toBeInTheDocument();
  });

  // Review point 1 ("ada yg 0 sekolah masih muncul ketika filter aktif"):
  // the backend now excludes a non-matching exam from the response, but the
  // frontend guards on registration_count too — an exam the diversity
  // endpoint still returned with a zero count must not show a pill.
  it("never renders a diversity pill for an exam with registration_count 0, even if the endpoint still returned a zero row", async () => {
    examsState = { data: { data: sampleExams }, isLoading: false, isError: false, error: null };
    diversityState = {
      data: {
        data: [
          { exam_id: "e1", registration_count: 0, province_count: 0, city_count: 0, school_count: 0 },
        ],
      },
      isLoading: false,
      isError: false,
    };
    render(<ExamPackagesPage />);
    await screen.findByText("UTS Matematika");

    fireEvent.change(screen.getByLabelText("Filter Sekolah"), { target: { value: "sch-1" } });

    await waitFor(() => expect(useExamRegistrantDiversitySpy).toHaveBeenCalled());
    expect(screen.queryByTestId("exam-row-diversity")).not.toBeInTheDocument();
  });

  // Review point 3 ("filter by ujian belum ada"): a "pilih ujian" filter,
  // populated from the exams already loaded on the page.
  it("offers a specific-exam filter and includes exam_id once one is picked", async () => {
    examsState = { data: { data: sampleExams }, isLoading: false, isError: false, error: null };
    render(<ExamPackagesPage />);
    await screen.findByText("UTS Matematika");

    fireEvent.pointerDown(screen.getByRole("combobox", { name: "Filter Ujian" }), {
      button: 0,
      ctrlKey: false,
      pointerType: "mouse",
    });
    const listbox = await screen.findByRole("listbox");
    expect(within(listbox).getByText("UTS Matematika")).toBeInTheDocument();
    fireEvent.click(within(listbox).getByRole("option", { name: "UTS Matematika" }));

    await waitFor(() => {
      const lastCall = useExamRegistrantDiversitySpy.mock.calls.at(-1);
      expect(lastCall?.[1]).toBe(true);
      expect(lastCall?.[0]).toMatchObject({ exam_id: "e1" });
    });
  });

  // Review point 2 ("box jumlah/pendaftar/sekolah/kota seperti di detail"):
  // the box-summary shows 0 by default (no filter — never fetched) and the
  // real aggregated numbers once a filter is set.
  it("shows the box summary at 0 with no filter, then the real aggregate once a filter is set", async () => {
    examsState = { data: { data: sampleExams }, isLoading: false, isError: false, error: null };
    render(<ExamPackagesPage />);
    await screen.findByText("UTS Matematika");

    const summary = screen.getByTestId("exam-list-diversity-summary");
    expect(within(summary).getAllByText("0")).toHaveLength(4);
    for (const call of useExamRegistrantDiversitySummarySpy.mock.calls) {
      expect(call[1]).toBe(false);
    }

    diversitySummaryState = {
      data: { registration_count: 12, province_count: 3, city_count: 5, school_count: 7 },
      isLoading: false,
      isError: false,
    };
    fireEvent.pointerDown(screen.getByRole("combobox", { name: "Filter Ujian" }), {
      button: 0,
      ctrlKey: false,
      pointerType: "mouse",
    });
    const listbox = await screen.findByRole("listbox");
    fireEvent.click(within(listbox).getByRole("option", { name: "UTS Matematika" }));

    await waitFor(() => {
      const lastCall = useExamRegistrantDiversitySummarySpy.mock.calls.at(-1);
      expect(lastCall?.[1]).toBe(true);
      expect(lastCall?.[0]).toMatchObject({ exam_id: "e1" });
    });
  });

  // Review point 2 ("filter belum valid karena yg tidak di filter masih
  // muncul"): once a filter is set, the table itself must narrow to only
  // the exams the filter actually matched — not just the pill/box, with
  // every other loaded exam still showing as a row.
  it("hides exam rows the diversity filter did not match, not just their pill", async () => {
    examsState = { data: { data: sampleExams }, isLoading: false, isError: false, error: null };
    render(<ExamPackagesPage />);
    await screen.findByText("UTS Matematika");
    expect(screen.getByText("UAS IPA")).toBeInTheDocument();
    expect(screen.getByText("Tryout Lama")).toBeInTheDocument();

    diversityState = {
      data: { data: [{ exam_id: "e1", registration_count: 2, province_count: 1, city_count: 1, school_count: 1 }] },
      isLoading: false,
      isError: false,
    };
    fireEvent.change(screen.getByLabelText("Filter Sekolah"), { target: { value: "sch-1" } });

    await waitFor(() => expect(screen.queryByText("UAS IPA")).not.toBeInTheDocument());
    expect(screen.queryByText("Tryout Lama")).not.toBeInTheDocument();
    expect(screen.getByText("UTS Matematika")).toBeInTheDocument();
  });

  it("shows a filtered-empty message, not the generic empty message, when no exam matches the filter", async () => {
    examsState = { data: { data: sampleExams }, isLoading: false, isError: false, error: null };
    render(<ExamPackagesPage />);
    await screen.findByText("UTS Matematika");

    diversityState = { data: { data: [] }, isLoading: false, isError: false };
    fireEvent.change(screen.getByLabelText("Filter Sekolah"), { target: { value: "sch-1" } });

    expect(await screen.findByText("Tidak ada ujian yang cocok dengan filter ini.")).toBeInTheDocument();
    expect(screen.queryByText("Belum ada ujian")).not.toBeInTheDocument();
  });

  it("filters the loaded rows by Status from the Filter popover, shows a chip, and Semua clears it", async () => {
    examsState = { data: { data: filterExams }, isLoading: false, isError: false, error: null };
    render(<ExamPackagesPage />);
    await screen.findByText("Ujian Lampau");

    await userEvent.click(screen.getByRole("button", { name: /^Filter/ }));
    await pick("Status", "Akan datang");

    expect(screen.getByText("Ujian Mendatang")).toBeInTheDocument();
    expect(screen.queryByText("Ujian Lampau")).not.toBeInTheDocument();
    expect(screen.queryByText("Ujian Tanpa Jadwal")).not.toBeInTheDocument();
    expect(within(screen.getByRole("group", { name: "Filter aktif" })).getByText("Status: Akan datang")).toBeInTheDocument();

    await pick("Status", "Semua");
    expect(screen.getByText("Ujian Lampau")).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Filter aktif" })).not.toBeInTheDocument();
  });

  it("filters by Produk and removes the filter from its chip", async () => {
    examsState = { data: { data: filterExams }, isLoading: false, isError: false, error: null };
    render(<ExamPackagesPage />);
    await screen.findByText("Ujian Lampau");

    await userEvent.click(screen.getByRole("button", { name: /^Filter/ }));
    await pick("Produk", "Terbit");
    expect(screen.getAllByRole("row").slice(1)).toHaveLength(1);
    expect(screen.getByText("Ujian Lampau")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Hapus filter: Produk: Terbit" }));
    expect(screen.getAllByRole("row").slice(1)).toHaveLength(3);
  });

  it("sorts the loaded rows by most registrants", async () => {
    examsState = { data: { data: filterExams }, isLoading: false, isError: false, error: null };
    render(<ExamPackagesPage />);
    await screen.findByText("Ujian Lampau");

    await userEvent.click(screen.getByRole("combobox", { name: "Urutkan" }));
    await userEvent.click(await screen.findByRole("option", { name: "Pendaftar terbanyak" }));

    const titles = screen.getAllByRole("row").slice(1).map((r) => within(r).getAllByRole("cell")[0].textContent);
    expect(titles[0]).toContain("Ujian Mendatang");
    expect(titles[2]).toContain("Ujian Lampau");
  });
});

describe("ExamPackagesPage loaded-rows-only filters", () => {
  beforeEach(() => {
    examsQuery = undefined;
  });

  const partialState = (next?: string) => ({
    data: { data: filterExams, next_cursor: next },
    isLoading: false,
    isError: false,
    error: null,
  });

  it("shows a loaded-only empty state with Muat lagi and a '+' count when a filter matches nothing and more pages exist", async () => {
    examsState = partialState("c2") as typeof examsState;
    render(<ExamPackagesPage />);
    await screen.findByText("Ujian Lampau");

    await userEvent.click(screen.getByRole("button", { name: /^Filter/ }));
    await pick("Status", "Selesai");
    await pick("Produk", "Belum terbit");
    await pick("Status", "Akan datang");
    await pick("Produk", "Terbit");

    expect(screen.getByText(/Tidak ada yang cocok di data yang sudah dimuat/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Tampilkan 0+ hasil" })).toBeInTheDocument();
    expect(screen.getByText("0+ ujian")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Muat lebih" }).length).toBeGreaterThanOrEqual(1);
  });

  it("shows the plain empty state and a plain count when everything is loaded", async () => {
    examsState = partialState(undefined) as typeof examsState;
    render(<ExamPackagesPage />);
    await screen.findByText("Ujian Lampau");

    await userEvent.click(screen.getByRole("button", { name: /^Filter/ }));
    await pick("Status", "Akan datang");
    await pick("Produk", "Terbit");

    expect(screen.queryByText(/data yang sudah dimuat/)).not.toBeInTheDocument();
    expect(screen.getByText("0 ujian")).toBeInTheDocument();
  });

  it("disables non-default sorts while nextCursor is set and enables them when it is not", async () => {
    examsState = partialState("c2") as typeof examsState;
    const { unmount } = render(<ExamPackagesPage />);
    await screen.findByText("Ujian Lampau");
    expect(screen.getByText(/Urutan lain aktif setelah semua data dimuat/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole("combobox", { name: "Urutkan" }));
    expect(await screen.findByRole("option", { name: "Jadwal terdekat" })).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByRole("option", { name: "Urutan bawaan" })).not.toHaveAttribute("aria-disabled", "true");
    unmount();

    examsState = partialState(undefined) as typeof examsState;
    render(<ExamPackagesPage />);
    await screen.findByText("Ujian Lampau");
    await userEvent.click(screen.getByRole("combobox", { name: "Urutkan" }));
    expect(await screen.findByRole("option", { name: "Jadwal terdekat" })).not.toHaveAttribute("aria-disabled", "true");
  });

  it("labels the product-off filter 'Belum terbit'", async () => {
    examsState = partialState(undefined) as typeof examsState;
    render(<ExamPackagesPage />);
    await screen.findByText("Ujian Lampau");
    await userEvent.click(screen.getByRole("button", { name: /^Filter/ }));
    await userEvent.click(screen.getByRole("combobox", { name: "Produk" }));
    expect(await screen.findByRole("option", { name: "Belum terbit" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Draf" })).not.toBeInTheDocument();
  });
});
