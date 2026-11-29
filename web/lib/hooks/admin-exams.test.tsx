import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, waitFor, act } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  useGradingSessions,
  useSessionEssays,
  useGradeEssay,
  useExamRoster,
  useExamRegistrationCounts,
  exportExamRoster,
  useExams,
  adminExamsKeys,
  serializeCertificateTemplate,
} from "./admin-exams";
import { examKeys } from "./exam";
import type {
  GradingSessionItem,
  GradingEssayItem,
  ExamRosterEntry,
  CertificateLayout,
} from "@/lib/types";

const mockAuthFetch = vi.fn();

vi.mock("@/lib/api", () => ({
  API_BASE: "http://localhost:8080/api/v1",
  authFetch: (...args: Parameters<typeof mockAuthFetch>) => mockAuthFetch(...args),
  ApiError: class extends Error {
    code: string;
    status: number;
    constructor(code: string, message: string, status: number) {
      super(message);
      this.code = code;
      this.status = status;
    }
  },
}));

vi.mock("@/stores/auth", () => ({
  useAuthStore: {
    getState: () => ({ token: "test-token" }),
  },
}));

describe("admin-exams grading hooks", () => {
  beforeEach(() => {
    mockAuthFetch.mockReset();
  });

  afterEach(() => {
    vi.clearAllTimers();
  });

  it("useGradingSessions fetches GET /admin/exams/:id/grading", async () => {
    const items: GradingSessionItem[] = [
      {
        session_id: "s1",
        student_id: "u1",
        student_name: "Budi",
        submitted_at: "2026-06-30T10:00:00Z",
        ungraded_essay_count: 2,
      },
    ];
    mockAuthFetch.mockResolvedValueOnce({ data: items });

    const { wrapper } = wrapperFactory();
    const { result } = renderHook(() => useGradingSessions("e1"), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(mockAuthFetch).toHaveBeenCalledWith("/admin/exams/e1/grading");
    expect(result.current.data?.data).toEqual(items);
  });

  it("useSessionEssays fetches GET /admin/sessions/:id/essays", async () => {
    const items: GradingEssayItem[] = [
      {
        question_id: "q1",
        body: "Explain X",
        answer: "My answer",
        point_correct: 5,
        score: null,
        grader_comment: null,
        graded_at: null,
      },
    ];
    mockAuthFetch.mockResolvedValueOnce({ data: items });

    const { wrapper } = wrapperFactory();
    const { result } = renderHook(() => useSessionEssays("s1"), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(mockAuthFetch).toHaveBeenCalledWith("/admin/sessions/s1/essays");
    expect(result.current.data?.data).toEqual(items);
  });

  it("useGradeEssay posts to /admin/sessions/:id/grade and invalidates essays, grading list, and session result", async () => {
    mockAuthFetch.mockResolvedValueOnce({ status: "ok", score: 7 });

    const { wrapper, queryClient } = wrapperFactory();
    const spy = vi.spyOn(queryClient, "invalidateQueries");
    const { result } = renderHook(() => useGradeEssay("s1"), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({ question_id: "q1", score: 4, comment: "Good" });
    });

    expect(mockAuthFetch).toHaveBeenCalledWith("/admin/sessions/s1/grade", {
      method: "POST",
      body: JSON.stringify({ question_id: "q1", score: 4, comment: "Good" }),
    });
    expect(spy).toHaveBeenCalledWith({ queryKey: adminExamsKeys.sessionEssays("s1") });
    expect(spy).toHaveBeenCalledWith({ queryKey: adminExamsKeys.gradingLists() });
    expect(spy).toHaveBeenCalledWith({ queryKey: examKeys.result("s1") });
  });

  it("useExamRoster requests the selected sort and cursor page", async () => {
    const rows: ExamRosterEntry[] = [
      {
        registration_id: "r1",
        student_id: "s1",
        student_name: "Andi Saputra",
        student_username: "andi123",
        participant_number: 1,
        participant_no: "250620-0042-000001",
        status: "registered",
        checked_in_at: null,
        token: "TOKEN-ANDI-001",
      },
    ];
    mockAuthFetch.mockResolvedValueOnce({ data: rows });

    const { wrapper } = wrapperFactory();
    const { result } = renderHook(
      () => useExamRoster("e1", { sort: "desc", cursor: "cursor-2", limit: 20 }),
      { wrapper },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(mockAuthFetch).toHaveBeenCalledWith(
      "/admin/exams/e1/registrations?cursor=cursor-2&limit=20&sort=desc",
    );
    expect(result.current.data?.data).toEqual(rows);
  });

  it("useExamRoster passes an event-prefixed participant_no through untouched", async () => {
    const rows = [
      {
        registration_id: "r1",
        student_id: "s1",
        student_name: "Andi Saputra",
        student_username: "andi123",
        participant_number: 1,
        participant_no: "ESOL-250620-0042-000001",
        status: "registered",
        checked_in_at: null,
        token: "TOKEN-ANDI-001",
      },
    ] as ExamRosterEntry[];
    mockAuthFetch.mockResolvedValueOnce({ data: rows });

    const { wrapper } = wrapperFactory();
    const { result } = renderHook(() => useExamRoster("e1", {}), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.data[0].participant_no).toBe("ESOL-250620-0042-000001");
  });

  it("useExamRoster forwards the student-name search filter", async () => {
    mockAuthFetch.mockResolvedValueOnce({ data: [] });

    const { wrapper } = wrapperFactory();
    const { result } = renderHook(
      () => useExamRoster("e1", { sort: "asc", limit: 20, q: "andi" }),
      { wrapper },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(mockAuthFetch).toHaveBeenCalledWith(
      "/admin/exams/e1/registrations?limit=20&sort=asc&q=andi",
    );
  });

  it("useExamRegistrationCounts requests the per-status counts endpoint", async () => {
    mockAuthFetch.mockResolvedValueOnce({
      total: 3,
      registered: 2,
      checked_in: 0,
      submitted: 0,
      revoked: 1,
    });

    const { wrapper } = wrapperFactory();
    const { result } = renderHook(() => useExamRegistrationCounts("e1"), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(mockAuthFetch).toHaveBeenCalledWith("/admin/exams/e1/registrations/counts");
    expect(result.current.data).toEqual({
      total: 3,
      registered: 2,
      checked_in: 0,
      submitted: 0,
      revoked: 1,
    });
  });

  it("useExams() with no argument still requests GET /admin/exams — monitor/ProductModal call sites are unaffected", async () => {
    mockAuthFetch.mockResolvedValueOnce({ data: [] });

    const { wrapper } = wrapperFactory();
    const { result } = renderHook(() => useExams(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(mockAuthFetch).toHaveBeenCalledWith("/admin/exams");
  });

  it("useExams({ status }) requests GET /admin/exams?status=<status>", async () => {
    mockAuthFetch.mockResolvedValueOnce({ data: [] });

    const { wrapper } = wrapperFactory();
    const { result } = renderHook(() => useExams({ status: "draft" }), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(mockAuthFetch).toHaveBeenCalledWith("/admin/exams?status=draft");
  });

  it("useExams({ q }) requests GET /admin/exams?q=<q>", async () => {
    mockAuthFetch.mockResolvedValueOnce({ data: [] });

    const { wrapper } = wrapperFactory();
    const { result } = renderHook(() => useExams({ q: "matematika" }), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(mockAuthFetch).toHaveBeenCalledWith("/admin/exams?q=matematika");
  });

  it("useExams({ q: undefined, status: undefined }) requests /admin/exams with no query string", async () => {
    mockAuthFetch.mockResolvedValueOnce({ data: [] });

    const { wrapper } = wrapperFactory();
    const { result } = renderHook(() => useExams({ q: undefined, status: undefined }), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(mockAuthFetch).toHaveBeenCalledWith("/admin/exams");
  });
});

describe("exportExamRoster", () => {
  beforeEach(() => {
    URL.createObjectURL = vi.fn().mockReturnValue("blob:test-url");
    URL.revokeObjectURL = vi.fn();
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("downloads the complete roster from the dedicated export endpoint", async () => {
    const blob = new Blob(["No. Peserta,Nama\n"], { type: "text/csv" });
    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      ok: true,
      blob: () => Promise.resolve(blob),
    });

    await exportExamRoster("exam-1");

    expect(global.fetch).toHaveBeenCalledWith(
      "http://localhost:8080/api/v1/admin/exams/exam-1/registrations/export",
      { headers: { Authorization: "Bearer test-token" } },
    );
    expect(URL.createObjectURL).toHaveBeenCalledWith(blob);
  });

  it("names the downloaded file from the backend's Content-Disposition header", async () => {
    const blob = new Blob(["No. Peserta,Nama\n"], { type: "text/csv" });
    const anchor = document.createElement("a");
    const createElementSpy = vi.spyOn(document, "createElement").mockReturnValue(anchor);
    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      ok: true,
      blob: () => Promise.resolve(blob),
      headers: { get: (name: string) => (name === "Content-Disposition" ? 'attachment; filename="Try-Out-UTBK_20261126-153000.csv"' : null) },
    });

    await exportExamRoster("exam-1");

    expect(anchor.download).toBe("Try-Out-UTBK_20261126-153000.csv");
    createElementSpy.mockRestore();
  });

  it("falls back to roster.csv when the response carries no Content-Disposition header", async () => {
    const blob = new Blob(["No. Peserta,Nama\n"], { type: "text/csv" });
    const anchor = document.createElement("a");
    const createElementSpy = vi.spyOn(document, "createElement").mockReturnValue(anchor);
    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      ok: true,
      blob: () => Promise.resolve(blob),
    });

    await exportExamRoster("exam-1");

    expect(anchor.download).toBe("roster.csv");
    createElementSpy.mockRestore();
  });

  it("rejects a failed export response without downloading the error body", async () => {
    const blob = vi.fn();
    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      ok: false,
      status: 403,
      blob,
    });

    await expect(exportExamRoster("exam-1")).rejects.toMatchObject({
      code: "HTTP_403",
      status: 403,
    });
    expect(blob).not.toHaveBeenCalled();
    expect(URL.createObjectURL).not.toHaveBeenCalled();
  });
});

describe("serializeCertificateTemplate", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("posts the layout to the web-server serializer route and returns its html", async () => {
    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve({ html: "<html></html>" }),
    });
    const layout: CertificateLayout = {
      page: { width_mm: 297, height_mm: 210 },
      background: { kind: "builtin", ref: "classic" },
      fields: [],
    };

    await expect(serializeCertificateTemplate(layout)).resolves.toBe("<html></html>");

    expect(global.fetch).toHaveBeenCalledWith(
      "/web-api/certificate-template",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ layout }),
      },
    );
  });

  it("rejects a failed serialization response", async () => {
    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      ok: false,
      status: 500,
    });
    const layout: CertificateLayout = {
      page: { width_mm: 297, height_mm: 210 },
      background: { kind: "builtin", ref: "classic" },
      fields: [],
    };

    await expect(serializeCertificateTemplate(layout)).rejects.toMatchObject({
      code: "HTTP_500",
      status: 500,
    });
  });
});

function wrapperFactory() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return {
    wrapper: ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    ),
    queryClient,
  };
}
