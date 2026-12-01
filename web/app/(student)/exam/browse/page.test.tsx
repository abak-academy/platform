import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import BrowseCompetitionsPage from "./page";

const replace = vi.fn();
let profileState: { data: unknown; isLoading: boolean } = { data: undefined, isLoading: false };

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));
vi.mock("@/lib/hooks/students", () => ({ useProfile: () => profileState }));
vi.mock("@/lib/hooks/event-series", () => ({
  useEventSeries: () => ({ isLoading: false, data: [event()] }),
}));
vi.mock("@/components/catalog/EditionCard", () => ({
  EditionCard: ({ edition }: { edition: { title: string } }) => <div>{edition.title}</div>,
}));

const edition = (title: string, min: number | null, max: number | null) => ({
  product_id: title, exam_ids: [], title, stages: [], grade_min: min, grade_max: max,
  price: 0, image_url: "", phase: "open", scheduled_at: null, scheduled_end_at: null, available_until: null,
});
function event() {
  return { slug: "e", name: "E", short_name: null, scope: "national", open_editions: [edition("Kelas5", 4, 6), edition("Kelas10", 10, 12)] };
}
const complete = { name: "A", email: "a@b.c", phone: "1", school_id: "s", grade: 5, dob: "2014-01-01" };

beforeEach(() => replace.mockClear());

describe("BrowseCompetitionsPage", () => {
  it("sends an incomplete profile to /profile and renders no editions", () => {
    profileState = { data: { ...complete, dob: null }, isLoading: false };
    render(<BrowseCompetitionsPage />);
    expect(replace).toHaveBeenCalledWith("/profile?next=/exam/browse");
    expect(screen.queryByText("Kelas5")).not.toBeInTheDocument();
  });

  it("lets through a profile with no email but school, grade and dob", () => {
    profileState = { data: { ...complete, email: "" }, isLoading: false };
    render(<BrowseCompetitionsPage />);
    expect(replace).not.toHaveBeenCalled();
    expect(screen.getByText("Kelas5")).toBeInTheDocument();
  });

  it("labels the grade filter with the display name", () => {
    profileState = { data: { ...complete, grade: 13 }, isLoading: false };
    render(<BrowseCompetitionsPage />);
    expect(screen.getByText(/\(S1\)/)).toBeInTheDocument();
  });

  it("waits for the profile before deciding", () => {
    profileState = { data: undefined, isLoading: true };
    render(<BrowseCompetitionsPage />);
    expect(replace).not.toHaveBeenCalled();
  });

  it("defaults to editions that fit the student's grade", () => {
    profileState = { data: complete, isLoading: false };
    render(<BrowseCompetitionsPage />);
    expect(replace).not.toHaveBeenCalled();
    expect(screen.getByText("Kelas5")).toBeInTheDocument();
    expect(screen.queryByText("Kelas10")).not.toBeInTheDocument();
  });

  it("filters editions by the search text", () => {
    profileState = { data: complete, isLoading: false };
    render(<BrowseCompetitionsPage />);
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "zzz" } });
    expect(screen.queryByText("Kelas5")).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "KELAS5" } });
    expect(screen.getByText("Kelas5")).toBeInTheDocument();
  });

  it("links back to My Competitions", () => {
    profileState = { data: complete, isLoading: false };
    render(<BrowseCompetitionsPage />);
    expect(screen.getByRole("link", { name: /Kembali ke Kompetisi/ })).toHaveAttribute("href", "/exam");
  });
});
