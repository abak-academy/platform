import { describe, expect, it } from "vitest";
import { profileUpdateErrorMessage } from "./profile-update-errors";
import { ApiError } from "@/lib/api";
import { t } from "@/lib/i18n";

const tr = (key: Parameters<typeof t>[1]) => t("id", key);

describe("profileUpdateErrorMessage", () => {
  it("humanizes every error code UpdateProfile can realistically return", () => {
    const cases: [string, RegExp][] = [
      ["email_taken", /email.*sudah digunakan/i],
      ["invalid_jenjang", /jenjang/i],
      ["incomplete_address", /provinsi.*kota|kota.*provinsi/i],
      ["invalid_provinsi", /provinsi/i],
      ["invalid_kota", /kota/i],
      ["invalid_kecamatan", /kecamatan/i],
      ["invalid_kode_pos", /kode pos/i],
      ["school_not_found", /sekolah/i],
      ["school_deactivated", /sekolah.*tidak aktif|tidak aktif/i],
      ["invalid_request", /./],
      ["user_not_found", /./],
    ];
    for (const [code, pattern] of cases) {
      const message = profileUpdateErrorMessage(new ApiError(code, "raw backend text", 422), tr);
      expect(message, `code ${code}`).toMatch(pattern);
      expect(message, `code ${code} must not leak the raw server message`).not.toBe("raw backend text");
    }
  });

  it("falls back to the server message for an unrecognized code", () => {
    const err = new ApiError("something_else", "pesan server", 500);
    expect(profileUpdateErrorMessage(err, tr)).toBe("pesan server");
  });

  it("falls back to a generic message for a non-ApiError", () => {
    expect(profileUpdateErrorMessage(new Error("boom"), tr)).toBe(tr("profile_err_generic"));
  });
});
