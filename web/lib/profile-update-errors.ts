import { ApiError } from "@/lib/api";
import type { I18nKey } from "@/lib/i18n";

type Translate = (key: I18nKey) => string;

// profileUpdateErrorMessage turns an UpdateProfile failure into a sentence
// the student can act on, for both places that call it during checkout: the
// cart's CompleteProfileModal and the onboarding complete-profile page.
export function profileUpdateErrorMessage(err: unknown, t: Translate): string {
  if (!(err instanceof ApiError)) return t("profile_err_generic");
  switch (err.code) {
    case "email_taken":
      return t("profile_err_email_taken");
    case "invalid_jenjang":
      return t("profile_err_invalid_jenjang");
    case "incomplete_address":
      return t("profile_err_incomplete_address");
    case "invalid_provinsi":
      return t("profile_err_invalid_provinsi");
    case "invalid_kota":
      return t("profile_err_invalid_kota");
    case "invalid_kecamatan":
      return t("profile_err_invalid_kecamatan");
    case "invalid_kode_pos":
      return t("profile_err_invalid_kode_pos");
    case "school_not_found":
      return t("profile_err_school_not_found");
    case "school_deactivated":
      return t("profile_err_school_deactivated");
    case "invalid_request":
      return t("profile_err_invalid_request");
    case "user_not_found":
      return t("profile_err_user_not_found");
    default:
      return err.message || t("profile_err_generic");
  }
}
