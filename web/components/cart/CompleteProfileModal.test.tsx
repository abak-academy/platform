import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { toast } from "sonner";
import { ApiError } from "@/lib/api";
import { CompleteProfileModal } from "./CompleteProfileModal";
import type { User } from "@/lib/types";

const mockMutate = vi.fn();

vi.mock("@/lib/hooks/students", () => ({
  useUpdateProfile: () => ({ mutate: mockMutate, isPending: false }),
}));

vi.mock("@/components/SchoolPicker", () => ({
  SchoolPicker: () => <div data-testid="school-picker" />,
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

const completeProfile: User = {
  id: "u1",
  name: "Siswa Lengkap",
  email: "siswa@example.test",
  phone: "081234567890",
  dob: "2008-01-01",
  grade: 10,
  school_id: "school-1",
};

function renderModal(profile: User = completeProfile) {
  return render(<CompleteProfileModal open profile={profile} />);
}

describe("CompleteProfileModal", () => {
  beforeEach(() => {
    mockMutate.mockReset();
    (toast.error as ReturnType<typeof vi.fn>).mockReset();
  });

  it("renders the submit button enabled for an already-complete profile", () => {
    renderModal();
    const submit = screen.getByRole("button", { name: /simpan & lanjut checkout/i });
    expect(submit).toBeEnabled();
  });

  it("shows the humanized message for email_taken instead of the generic toast", async () => {
    mockMutate.mockImplementation((_data, opts) => {
      opts?.onError?.(new ApiError("email_taken", "email already exists", 409));
    });
    renderModal();

    fireEvent.click(screen.getByRole("button", { name: /simpan & lanjut checkout/i }));

    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    const message = (toast.error as ReturnType<typeof vi.fn>).mock.calls[0][0] as string;
    expect(message).toMatch(/email.*sudah digunakan/i);
    expect(message).not.toBe("email already exists");
  });

  it("shows the humanized message for incomplete_address", async () => {
    mockMutate.mockImplementation((_data, opts) => {
      opts?.onError?.(new ApiError("incomplete_address", "province/city/district required together", 422));
    });
    renderModal();

    fireEvent.click(screen.getByRole("button", { name: /simpan & lanjut checkout/i }));

    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    const message = (toast.error as ReturnType<typeof vi.fn>).mock.calls[0][0] as string;
    expect(message).toMatch(/provinsi.*kota|kota.*provinsi/i);
  });

  it("falls back to a generic message for an unrecognized error code", async () => {
    mockMutate.mockImplementation((_data, opts) => {
      opts?.onError?.(new ApiError("some_unmapped_code", "", 500));
    });
    renderModal();

    fireEvent.click(screen.getByRole("button", { name: /simpan & lanjut checkout/i }));

    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    const message = (toast.error as ReturnType<typeof vi.fn>).mock.calls[0][0] as string;
    expect(message).toBe("Gagal menyimpan profil. Silakan coba lagi.");
  });
});
