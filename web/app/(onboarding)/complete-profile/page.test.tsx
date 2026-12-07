import * as React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "sonner";
import { ApiError } from "@/lib/api";
import CompleteProfilePage from "./page";

const replace = vi.fn();
const mutateAsync = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace }),
}));

let authStore = {
  token: "token" as string | null,
  user: { name: "Google Student" } as { name?: string } | null,
};

vi.mock("@/stores/auth", () => ({
  useAuthStore: (selector: (state: typeof authStore) => unknown) => selector(authStore),
}));

type ProfileData = {
  auth_provider: "google" | "password";
  school_id?: string;
  grade?: number;
};

let profileState: { data: ProfileData; isLoading: boolean } = {
  data: { auth_provider: "google" },
  isLoading: false,
};

vi.mock("@/lib/hooks/students", () => ({
  studentsKeys: { profile: () => ["students", "profile"] },
  useProfile: () => profileState,
  useSchoolById: () => ({ data: null, isLoading: false }),
  useUpdateProfile: () => ({ mutateAsync }),
}));


vi.mock("@/components/SchoolPicker", () => {
  const schools = [
    { id: "school-1", name: "School One", school_types: ["SMA", "SMK"] },
    { id: "s1", name: "SMAN 1 Jakarta", school_types: ["SMA", "SMK"] },
    { id: "s2", name: "SMAN 2 Bandung", school_types: ["SMP", "SMA"] },
  ];
  return {
    SchoolPicker: ({ id = "school", value = "", onChange, allowUnlisted, unlistedName = "", onUnlistedNameChange }: { id?: string; value?: string; onChange: (school: { id: string; name: string; school_types?: string[] } | null) => void; allowUnlisted?: boolean; unlistedName?: string; onUnlistedNameChange?: (value: string) => void }) => {
      if (allowUnlisted && unlistedName) {
        return (
          <input
            id={id}
            aria-label="Tulis nama sekolah Anda"
            value={unlistedName.trimStart()}
            onChange={(event) => {
              onChange(null);
              onUnlistedNameChange?.(event.target.value);
            }}
          />
        );
      }
      return (
        <div>
          <button type="button" role="combobox" aria-label="Sekolah">
            {schools.find((school) => school.id === value)?.name ?? "Pilih sekolah"}
          </button>
          {schools.map((school) => (
            <button
              key={school.id}
              type="button"
              role="option"
              onClick={() => {
                onUnlistedNameChange?.("");
                onChange(school);
              }}
            >
              {school.name}
            </button>
          ))}
          {allowUnlisted ? (
            <button
              type="button"
              role="option"
              onClick={() => {
                onChange(null);
                onUnlistedNameChange?.(" ");
              }}
            >
              Sekolah tidak ditemukan / tidak ada di daftar
            </button>
          ) : null}
        </div>
      );
    },
  };
});
vi.mock("@/components/ui/select", () => ({
  Select: ({
    children,
    value,
    onValueChange,
  }: {
    children: React.ReactNode;
    value: string;
    onValueChange: (value: string) => void;
  }) => (
    <select value={value} onChange={(event) => onValueChange(event.target.value)}>
      {children}
    </select>
  ),
  SelectTrigger: () => null,
  SelectValue: () => null,
  SelectContent: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  SelectGroup: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  SelectLabel: () => null,
  SelectItem: ({ children, value }: { children: React.ReactNode; value: string }) => (
    <option value={value}>{children}</option>
  ),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

describe("CompleteProfilePage", () => {
  beforeEach(() => {
    replace.mockReset();
    mutateAsync.mockReset();
    mutateAsync.mockResolvedValue({});
    (toast.error as ReturnType<typeof vi.fn>).mockReset();
    authStore = { token: "token", user: { name: "Google Student" } };
    profileState = { data: { auth_provider: "google" }, isLoading: false };
  });

  it("renders school, jenjang, and grade fields for an incomplete Google student", () => {
    renderPage();

    expect(screen.getByLabelText("Nama")).toHaveValue("Google Student");
    expect(screen.getAllByRole("combobox")).toHaveLength(3);
  });

  it("offers the full TK–S3 grade span before jenjang is chosen and narrows after", async () => {
    renderPage();

    const [, jenjang, grade] = screen.getAllByRole("combobox") as HTMLSelectElement[];
    const optionsBefore = Array.from(grade.options).map((o) => o.text);
    expect(optionsBefore).toContain("TK");
    expect(optionsBefore).toContain("12");
    expect(optionsBefore).toContain("S1");
    expect(optionsBefore).toContain("S3");

    fireEvent.change(jenjang, { target: { value: "TK" } });
    const optionsAfter = Array.from(grade.options).map((o) => o.text);
    expect(optionsAfter).toContain("TK");
    expect(optionsAfter).not.toContain("12");

    fireEvent.click(screen.getByRole("option", { name: "School One" }));
    fireEvent.change(grade, { target: { value: "0" } });
    fireEvent.click(screen.getByRole("button", { name: "Lanjutkan" }));

    await waitFor(() =>
      expect(mutateAsync).toHaveBeenCalledWith(
        expect.objectContaining({ grade: 0, jenjang: "TK" }),
      ),
    );
  });

  it("waits for profile invalidation before reopening the student app", async () => {
    const invalidation = deferred<void>();
    const queryClient = new QueryClient();
    vi.spyOn(queryClient, "invalidateQueries").mockReturnValue(invalidation.promise);
    renderPage(queryClient);

    const [, , grade] = screen.getAllByRole("combobox");
    fireEvent.click(screen.getByRole("option", { name: "School One" }));
    fireEvent.change(grade, { target: { value: "12" } });
    fireEvent.click(screen.getByRole("button", { name: "Lanjutkan" }));

    await waitFor(() =>
      expect(mutateAsync).toHaveBeenCalledWith({
        name: "Google Student",
        school_id: "school-1",
        unlisted_school_name: "",
        grade: 12,
      }),
    );
    expect(replace).not.toHaveBeenCalledWith("/");

    invalidation.resolve();
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/"));
  });

  it.each([
    ["complete Google", { auth_provider: "google" as const, school_id: "school-1", grade: 12 }],
    ["password", { auth_provider: "password" as const }],
  ])("redirects a %s profile away from onboarding", async (_name, data) => {
    profileState = { data, isLoading: false };

    renderPage();

    await waitFor(() => expect(replace).toHaveBeenCalledWith("/"));
  });

  it("redirects to login without a token", async () => {
    authStore = { token: null, user: null };

    renderPage();

    await waitFor(() => expect(replace).toHaveBeenCalledWith("/login"));
  });

  it("swaps the school select for a free-text input when the unlisted option is chosen", () => {
    renderPage();

    fireEvent.click(screen.getByRole("option", { name: /sekolah tidak ditemukan/i }));

    // Select should be gone (or hidden), replaced by a free-text input.
    expect(screen.queryByRole("combobox", { name: /sekolah/i })).toBeNull();
    const freeText = screen.getByLabelText("Tulis nama sekolah Anda");
    expect(freeText).toBeInTheDocument();
    expect(freeText.tagName).toBe("INPUT");
  });

  it("submits unlisted_school_name (and never school_id) when the unlisted option is used", async () => {
    renderPage();

    const [, , grade] = screen.getAllByRole("combobox");
    fireEvent.click(screen.getByRole("option", { name: /sekolah tidak ditemukan/i }));
    fireEvent.change(grade, { target: { value: "11" } });
    const freeText = screen.getByLabelText("Tulis nama sekolah Anda");
    fireEvent.change(freeText, { target: { value: "SMA Maju Bersama" } });
    fireEvent.click(screen.getByRole("button", { name: "Lanjutkan" }));

    await waitFor(() =>
      expect(mutateAsync).toHaveBeenCalledWith({
        name: "Google Student",
        school_id: "",
        unlisted_school_name: "SMA Maju Bersama",
        grade: 11,
      }),
    );
    const callArg = mutateAsync.mock.calls[0][0] as Record<string, unknown>;
    expect(callArg.school_id).toBe("");
  });

  it("shows a humanized message instead of the raw server error on submit failure", async () => {
    mutateAsync.mockRejectedValueOnce(new ApiError("invalid_kota", "kota_id must reference an existing city", 422));
    renderPage();

    const [, , grade] = screen.getAllByRole("combobox");
    fireEvent.click(screen.getByRole("option", { name: "School One" }));
    fireEvent.change(grade, { target: { value: "12" } });
    fireEvent.click(screen.getByRole("button", { name: "Lanjutkan" }));

    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    const message = (toast.error as ReturnType<typeof vi.fn>).mock.calls[0][0] as string;
    expect(message).not.toBe("kota_id must reference an existing city");
    expect(message).not.toBe("Gagal menyimpan profil.");
    expect(message).toMatch(/kota/i);
  });
});

function renderPage(queryClient = new QueryClient()) {
  return render(
    <QueryClientProvider client={queryClient}>
      <CompleteProfilePage />
    </QueryClientProvider>,
  );
}

function deferred<T>() {
  let resolve!: (value: T | PromiseLike<T>) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}
