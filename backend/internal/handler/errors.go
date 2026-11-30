package handler

import (
	"errors"
	"log/slog"
	"net/http"
	"strconv"
	"time"

	"akademi-bimbel/internal/repository"
	"akademi-bimbel/internal/service"
	"github.com/labstack/echo/v4"
)

type APIError struct {
	Code    string `json:"code"`
	Message string `json:"message"`
	Details any    `json:"details,omitempty"`
}

func mapServiceError(c echo.Context, err error) error {
	var status int
	var apiErr APIError
	switch {
	case errors.Is(err, service.ErrEmailTaken):
		status, apiErr = http.StatusConflict, APIError{Code: "email_taken", Message: err.Error()}
	case errors.Is(err, service.ErrInvalidCredentials):
		status, apiErr = http.StatusUnauthorized, APIError{Code: "invalid_credentials", Message: err.Error()}
	case errors.Is(err, service.ErrOTPRateLimit):
		retryAfter := 60 * time.Second
		var rl *service.OTPRateLimitError
		if errors.As(err, &rl) && rl.RetryAfter > 0 {
			retryAfter = rl.RetryAfter
		}
		c.Response().Header().Set("Retry-After", strconv.Itoa(int(retryAfter.Seconds())))
		status, apiErr = http.StatusTooManyRequests, APIError{Code: "rate_limited", Message: err.Error()}
	case errors.Is(err, service.ErrEmailDeliveryFailed):
		var edErr *service.EmailDeliveryError
		if errors.As(err, &edErr) && edErr.RetryAfter > 0 {
			c.Response().Header().Set("Retry-After", strconv.Itoa(int(edErr.RetryAfter.Seconds())))
		}
		status, apiErr = http.StatusServiceUnavailable, APIError{Code: "email_delivery_failed", Message: err.Error()}
	case errors.Is(err, service.ErrOTPExpired):
		status, apiErr = http.StatusUnprocessableEntity, APIError{Code: "otp_invalid", Message: err.Error()}
	case errors.Is(err, service.ErrOTPAttemptsExceeded):
		status, apiErr = http.StatusUnprocessableEntity, APIError{Code: "otp_attempts_exceeded", Message: err.Error()}
	case errors.Is(err, service.ErrInvalidOTP):
		status, apiErr = http.StatusUnprocessableEntity, APIError{Code: "otp_invalid", Message: err.Error()}
	case errors.Is(err, service.ErrInvalidPendingToken):
		status, apiErr = http.StatusUnprocessableEntity, APIError{Code: "otp_invalid", Message: err.Error()}
	case errors.Is(err, service.ErrInvalidRefreshToken):
		status, apiErr = http.StatusUnauthorized, APIError{Code: "invalid_refresh_token", Message: err.Error()}
	case errors.Is(err, service.ErrUserNotFound):
		status, apiErr = http.StatusNotFound, APIError{Code: "user_not_found", Message: err.Error()}
	case errors.Is(err, service.ErrInvalidResetToken):
		status, apiErr = http.StatusUnprocessableEntity, APIError{Code: "reset_invalid", Message: err.Error()}
	case errors.Is(err, service.ErrAccountDeactivated):
		status, apiErr = http.StatusForbidden, APIError{Code: "account_deactivated", Message: err.Error()}
	case errors.Is(err, service.ErrVerificationPending):
		status, apiErr = http.StatusForbidden, APIError{Code: "verification_pending", Message: err.Error()}
	case errors.Is(err, service.ErrInvalidToken):
		status, apiErr = http.StatusUnauthorized, APIError{Code: "invalid_google_token", Message: "invalid or expired Google token"}
	case errors.Is(err, service.ErrGoogleNotStudent):
		status, apiErr = http.StatusForbidden, APIError{Code: "google_not_student", Message: err.Error()}
	case errors.Is(err, service.ErrInvalidUUID):
		status, apiErr = http.StatusBadRequest, APIError{Code: "invalid_request", Message: err.Error()}
	case errors.Is(err, service.ErrWeakPassword):
		status, apiErr = http.StatusBadRequest, APIError{Code: "invalid_request", Message: err.Error(), Details: "password must be at least 8 characters"}
	case errors.Is(err, service.ErrInvalidSpecs):
		status, apiErr = http.StatusBadRequest, APIError{Code: "invalid_specs", Message: err.Error()}
	case errors.Is(err, service.ErrInvalidAgreementCheckboxes):
		status, apiErr = http.StatusBadRequest, APIError{Code: "invalid_agreement_checkboxes", Message: err.Error()}
	case errors.Is(err, service.ErrProductNotFound):
		status, apiErr = http.StatusNotFound, APIError{Code: "product_not_found", Message: err.Error()}
	case errors.Is(err, service.ErrProductGroupingNotFound):
		status, apiErr = http.StatusNotFound, APIError{Code: "product_grouping_not_found", Message: err.Error()}
	case errors.Is(err, service.ErrCourseNotFound):
		status, apiErr = http.StatusNotFound, APIError{Code: "course_not_found", Message: err.Error()}
	case errors.Is(err, service.ErrForbidden):
		status, apiErr = http.StatusForbidden, APIError{Code: "forbidden", Message: err.Error()}
	case errors.Is(err, service.ErrOutOfStock):
		status, apiErr = http.StatusConflict, APIError{Code: "out_of_stock", Message: err.Error()}
	case errors.Is(err, service.ErrInsufficientStock):
		status, apiErr = http.StatusConflict, APIError{Code: "insufficient_stock", Message: err.Error()}
	case errors.Is(err, service.ErrOrderNotEditable):
		status, apiErr = http.StatusConflict, APIError{Code: "order_not_editable", Message: err.Error()}
	case errors.Is(err, service.ErrOrderChanged):
		status, apiErr = http.StatusConflict, APIError{Code: "order_changed", Message: err.Error()}
	case errors.Is(err, service.ErrOrderNotFound):
		status, apiErr = http.StatusNotFound, APIError{Code: "order_not_found", Message: err.Error()}
	case errors.Is(err, service.ErrTestNotFound):
		status, apiErr = http.StatusNotFound, APIError{Code: "test_not_found", Message: err.Error()}
	case errors.Is(err, service.ErrQuestionNotFound):
		status, apiErr = http.StatusNotFound, APIError{Code: "question_not_found", Message: err.Error()}
	case errors.Is(err, service.ErrQuestionInLiveExam):
		status, apiErr = http.StatusConflict, APIError{Code: "question_in_published_exam", Message: err.Error()}
	case errors.Is(err, service.ErrQuestionFormatLocked):
		status, apiErr = http.StatusConflict, APIError{Code: "question_format_locked", Message: err.Error()}
	case errors.Is(err, service.ErrExamHasSessions):
		status, apiErr = http.StatusConflict, APIError{Code: "exam_has_sessions", Message: err.Error()}
	case errors.Is(err, service.ErrExamNotFound):
		status, apiErr = http.StatusNotFound, APIError{Code: "exam_not_found", Message: err.Error()}
	case errors.Is(err, service.ErrCertificateDisabled):
		status, apiErr = http.StatusNotFound, APIError{Code: "certificate_disabled", Message: err.Error()}
	case errors.Is(err, service.ErrCardDisabled):
		status, apiErr = http.StatusNotFound, APIError{Code: "card_disabled", Message: err.Error()}
	case errors.Is(err, service.ErrTopicNotFound):
		status, apiErr = http.StatusNotFound, APIError{Code: "topic_not_found", Message: err.Error()}
	case errors.Is(err, service.ErrRegistrationNotFound):
		status, apiErr = http.StatusNotFound, APIError{Code: "registration_not_found", Message: err.Error()}
	case errors.Is(err, service.ErrRegistrationRevoked):
		status, apiErr = http.StatusForbidden, APIError{Code: "registration_revoked", Message: err.Error()}
	case errors.Is(err, service.ErrRegistrationHasActiveSession):
		status, apiErr = http.StatusConflict, APIError{Code: "registration_has_active_session", Message: err.Error()}
	case errors.Is(err, service.ErrGroupingIncomplete):
		var incErr *service.GroupingIncompleteError
		errors.As(err, &incErr)
		return c.JSON(http.StatusUnprocessableEntity, map[string]any{"code": "validation_failed", "message": err.Error(), "missing": incErr.Missing})
	case errors.Is(err, service.ErrTestimonialIncomplete):
		var incErr *service.TestimonialIncompleteError
		errors.As(err, &incErr)
		return c.JSON(http.StatusUnprocessableEntity, map[string]any{"code": "validation_failed", "message": err.Error(), "missing": incErr.Missing})
	case errors.Is(err, service.ErrTestimonialNotFound):
		status, apiErr = http.StatusNotFound, APIError{Code: "testimonial_not_found", Message: err.Error()}
	case errors.Is(err, service.ErrGroupingHasProducts):
		status, apiErr = http.StatusConflict, APIError{Code: "grouping_has_products", Message: err.Error()}
	case errors.Is(err, repository.ErrGroupingPrefixTaken):
		status, apiErr = http.StatusConflict, APIError{Code: "grouping_prefix_taken", Message: err.Error()}
	case errors.Is(err, repository.ErrGroupingSlugTaken):
		status, apiErr = http.StatusConflict, APIError{Code: "grouping_slug_taken", Message: err.Error()}
	case errors.Is(err, service.ErrReviewNotPurchased):
		status, apiErr = http.StatusForbidden, APIError{Code: "review_not_purchased", Message: err.Error()}
	case errors.Is(err, service.ErrReviewNotFound):
		status, apiErr = http.StatusNotFound, APIError{Code: "review_not_found", Message: err.Error()}
	case errors.Is(err, service.ErrValidation):
		status, apiErr = http.StatusUnprocessableEntity, APIError{Code: "validation_failed", Message: err.Error()}
	case errors.Is(err, service.ErrInvalidPromo):
		status, apiErr = http.StatusUnprocessableEntity, APIError{Code: "invalid_promo", Message: err.Error()}
	case errors.Is(err, service.ErrPartnerStudentNotAllowed):
		status, apiErr = http.StatusForbidden, APIError{Code: "student_not_allowed", Message: err.Error()}
	case errors.Is(err, service.ErrPartnerProductNotAllowed):
		status, apiErr = http.StatusForbidden, APIError{Code: "product_not_allowed", Message: err.Error()}
	case errors.Is(err, service.ErrPartnerProductType):
		status, apiErr = http.StatusUnprocessableEntity, APIError{Code: "partner_product_type", Message: err.Error()}
	case errors.Is(err, service.ErrPartnerProgramOff):
		status, apiErr = http.StatusForbidden, APIError{Code: "partner_program_off", Message: err.Error()}
	case errors.Is(err, service.ErrParticipantAlreadyOwns):
		status, apiErr = http.StatusConflict, APIError{Code: "participant_already_owns", Message: err.Error()}
		var ownsErr *service.ParticipantAlreadyOwnsError
		if errors.As(err, &ownsErr) {
			apiErr.Details = map[string]any{"students": ownsErr.Students}
		}
	case errors.Is(err, service.ErrPromoQuotaInsufficient):
		status, apiErr = http.StatusUnprocessableEntity, APIError{Code: "promo_quota_insufficient", Message: err.Error()}
		var quotaErr *service.PromoQuotaInsufficientError
		if errors.As(err, &quotaErr) {
			apiErr.Details = map[string]any{"remaining": quotaErr.Remaining}
		}
	case errors.Is(err, service.ErrPromoMinStudents):
		status, apiErr = http.StatusUnprocessableEntity, APIError{Code: "promo_min_students", Message: err.Error()}
		var minErr *service.PromoMinStudentsError
		if errors.As(err, &minErr) {
			apiErr.Details = map[string]any{"min": minErr.Min}
		}
	case errors.Is(err, service.ErrPromoMinOrder):
		status, apiErr = http.StatusUnprocessableEntity, APIError{Code: "promo_min_order", Message: err.Error()}
	case errors.Is(err, service.ErrInvalidSignature):
		status, apiErr = http.StatusUnauthorized, APIError{Code: "invalid_signature", Message: err.Error()}
	case errors.Is(err, service.ErrCourseLinkRequired):
		status, apiErr = http.StatusUnprocessableEntity, APIError{Code: "course_required", Message: err.Error()}
	case errors.Is(err, service.ErrNoCourseAccess):
		status, apiErr = http.StatusUnprocessableEntity, APIError{Code: "no_course_access", Message: err.Error()}
	case errors.Is(err, service.ErrUnknownConfigKey):
		status, apiErr = http.StatusBadRequest, APIError{Code: "invalid_request", Message: err.Error()}
	case errors.Is(err, service.ErrConfigEncryption):
		status, apiErr = http.StatusInternalServerError, APIError{Code: "internal_error", Message: "config encryption failed"}
	case errors.Is(err, service.ErrCannotDeactivateSelf):
		status, apiErr = http.StatusForbidden, APIError{Code: "cannot_deactivate_self", Message: err.Error()}
	case errors.Is(err, service.ErrInvalidAdminRole):
		status, apiErr = http.StatusBadRequest, APIError{Code: "invalid_request", Message: err.Error()}
	case errors.Is(err, service.ErrGoogleAccountNoPassword):
		status, apiErr = http.StatusConflict, APIError{Code: "account_has_no_password", Message: err.Error()}
	case errors.Is(err, service.ErrInvalidRoleFilter):
		status, apiErr = http.StatusBadRequest, APIError{Code: "invalid_request", Message: err.Error()}
	case errors.Is(err, service.ErrInvalidStatusFilter):
		status, apiErr = http.StatusBadRequest, APIError{Code: "invalid_request", Message: err.Error()}
	case errors.Is(err, service.ErrAccountNoEmail):
		status, apiErr = http.StatusUnprocessableEntity, APIError{Code: "reset_invalid", Message: err.Error()}
	case errors.Is(err, service.ErrMissingField):
		status, apiErr = http.StatusBadRequest, APIError{Code: "invalid_request", Message: err.Error()}
	case errors.Is(err, service.ErrInvalidDateFormat):
		status, apiErr = http.StatusBadRequest, APIError{Code: "invalid_request", Message: err.Error()}
	case errors.Is(err, service.ErrAnnouncementNotFound):
		status, apiErr = http.StatusNotFound, APIError{Code: "announcement_not_found", Message: err.Error()}
	case errors.Is(err, service.ErrAnnouncementImmutable):
		status, apiErr = http.StatusConflict, APIError{Code: "announcement_immutable", Message: err.Error()}
	case errors.Is(err, service.ErrInvalidAnnouncementField):
		status, apiErr = http.StatusBadRequest, APIError{Code: "invalid_request", Message: err.Error()}
	case errors.Is(err, service.ErrSchoolNotFound):
		status, apiErr = http.StatusNotFound, APIError{Code: "school_not_found", Message: err.Error()}
	case errors.Is(err, service.ErrSchoolCodeTaken):
		status, apiErr = http.StatusConflict, APIError{Code: "school_code_taken", Message: err.Error()}
	case errors.Is(err, service.ErrSchoolNPSNTaken):
		status, apiErr = http.StatusConflict, APIError{Code: "school_npsn_taken", Message: err.Error()}
	case errors.Is(err, service.ErrInvalidSchoolNPSN):
		status, apiErr = http.StatusBadRequest, APIError{Code: "invalid_request", Message: err.Error()}
	case errors.Is(err, service.ErrInvalidSchoolName):
		status, apiErr = http.StatusBadRequest, APIError{Code: "invalid_request", Message: err.Error()}
	case errors.Is(err, service.ErrInvalidSchoolSearch):
		status, apiErr = http.StatusBadRequest, APIError{Code: "invalid_request", Message: err.Error()}
	case errors.Is(err, service.ErrIncompleteSchoolLocation):
		status, apiErr = http.StatusUnprocessableEntity, APIError{Code: "incomplete_school_location", Message: err.Error()}
	case errors.Is(err, service.ErrSchoolRequired):
		status, apiErr = http.StatusBadRequest, APIError{Code: "school_required", Message: err.Error()}
	case errors.Is(err, service.ErrSchoolNotAllowed):
		status, apiErr = http.StatusBadRequest, APIError{Code: "school_not_allowed", Message: err.Error()}
	case errors.Is(err, service.ErrSchoolDeactivated):
		status, apiErr = http.StatusConflict, APIError{Code: "school_deactivated", Message: err.Error()}
	case errors.Is(err, service.ErrStudentNotFound):
		status, apiErr = http.StatusNotFound, APIError{Code: "student_not_found", Message: err.Error()}
	case errors.Is(err, service.ErrInvalidJenjang):
		status, apiErr = http.StatusUnprocessableEntity, APIError{Code: "invalid_jenjang", Message: err.Error()}
	case errors.Is(err, service.ErrInvalidGender):
		status, apiErr = http.StatusUnprocessableEntity, APIError{Code: "invalid_gender", Message: err.Error()}
	case errors.Is(err, service.ErrIncompleteAddress):
		status, apiErr = http.StatusUnprocessableEntity, APIError{Code: "incomplete_address", Message: err.Error()}
	case errors.Is(err, service.ErrInvalidProvinsi):
		status, apiErr = http.StatusUnprocessableEntity, APIError{Code: "invalid_provinsi", Message: err.Error()}
	case errors.Is(err, service.ErrInvalidKota):
		status, apiErr = http.StatusUnprocessableEntity, APIError{Code: "invalid_kota", Message: err.Error()}
	case errors.Is(err, service.ErrInvalidKecamatan):
		status, apiErr = http.StatusUnprocessableEntity, APIError{Code: "invalid_kecamatan", Message: err.Error()}
	case errors.Is(err, service.ErrInvalidKodePos):
		status, apiErr = http.StatusUnprocessableEntity, APIError{Code: "invalid_kode_pos", Message: err.Error()}
	case errors.Is(err, service.ErrUsernameGenerationExhausted):
		status, apiErr = http.StatusServiceUnavailable, APIError{Code: "username_generation_exhausted", Message: err.Error()}
	case errors.Is(err, service.ErrCompetitionResultNotFound):
		status, apiErr = http.StatusNotFound, APIError{Code: "competition_result_not_found", Message: err.Error()}
	case errors.Is(err, service.ErrUploadNotFound):
		status, apiErr = http.StatusNotFound, APIError{Code: "upload_not_found", Message: err.Error()}
	case errors.Is(err, service.ErrInvalidCSV):
		status, apiErr = http.StatusUnprocessableEntity, APIError{Code: "invalid_csv", Message: err.Error()}
	case errors.Is(err, service.ErrMissingCSVHeader):
		status, apiErr = http.StatusUnprocessableEntity, APIError{Code: "invalid_csv_headers", Message: err.Error()}
	case errors.Is(err, service.ErrMissingSchoolCSVHeader):
		status, apiErr = http.StatusUnprocessableEntity, APIError{Code: "invalid_csv_headers", Message: err.Error()}
	case errors.Is(err, service.ErrRowLimitExceeded):
		status, apiErr = http.StatusUnprocessableEntity, APIError{Code: "row_limit_exceeded", Message: err.Error()}
	case errors.Is(err, service.ErrJobNotFound):
		status, apiErr = http.StatusNotFound, APIError{Code: "job_not_found", Message: err.Error()}
	case errors.Is(err, service.ErrAlreadyAttempted):
		status, apiErr = http.StatusConflict, APIError{Code: "already_attempted", Message: err.Error()}
	case errors.Is(err, service.ErrExamNotStarted):
		status, apiErr = http.StatusConflict, APIError{Code: "exam_not_started", Message: err.Error()}
	case errors.Is(err, service.ErrExamNotReady):
		status, apiErr = http.StatusUnprocessableEntity, APIError{Code: "exam_not_ready", Message: err.Error()}
	case errors.Is(err, service.ErrDeviceMismatch):
		status, apiErr = http.StatusForbidden, APIError{Code: "device_mismatch", Message: err.Error()}
	case errors.Is(err, service.ErrCheckinWindowClosed):
		status, apiErr = http.StatusConflict, APIError{Code: "checkin_window_closed", Message: err.Error()}
	case errors.Is(err, service.ErrExamWindowClosed):
		status, apiErr = http.StatusConflict, APIError{Code: "exam_window_closed", Message: err.Error()}
	case errors.Is(err, service.ErrNotCheckedIn):
		status, apiErr = http.StatusConflict, APIError{Code: "not_checked_in", Message: err.Error()}
	case errors.Is(err, service.ErrAlreadySubmitted):
		status, apiErr = http.StatusConflict, APIError{Code: "already_submitted", Message: err.Error()}
	case errors.Is(err, service.ErrSessionNotFound):
		status, apiErr = http.StatusNotFound, APIError{Code: "session_not_found", Message: err.Error()}
	case errors.Is(err, service.ErrInvalidViolationType):
		status, apiErr = http.StatusBadRequest, APIError{Code: "invalid_violation_type", Message: err.Error()}
	case errors.Is(err, service.ErrInvalidPosition):
		status, apiErr = http.StatusBadRequest, APIError{Code: "invalid_position", Message: err.Error()}
	case errors.Is(err, service.ErrGradeOutOfRange):
		status, apiErr = http.StatusUnprocessableEntity, APIError{Code: "grade_out_of_range", Message: err.Error()}
	case errors.Is(err, service.ErrNotEssayQuestion):
		status, apiErr = http.StatusUnprocessableEntity, APIError{Code: "not_essay_question", Message: err.Error()}
	case errors.Is(err, service.ErrResultHidden):
		status, apiErr = http.StatusForbidden, APIError{Code: "result_hidden", Message: err.Error()}
	case errors.Is(err, service.ErrResultNotReleased):
		status, apiErr = http.StatusConflict, APIError{Code: "result_not_released", Message: err.Error()}
	case errors.Is(err, service.ErrSessionNotGraded):
		status, apiErr = http.StatusConflict, APIError{Code: "session_not_graded", Message: err.Error()}
	case errors.Is(err, service.ErrLeaderboardNotAvailable):
		status, apiErr = http.StatusForbidden, APIError{Code: "leaderboard_not_available", Message: err.Error()}
	case errors.Is(err, service.ErrSectionLocked):
		status, apiErr = http.StatusUnprocessableEntity, APIError{Code: "section_locked", Message: err.Error()}
	case errors.Is(err, service.ErrSectionNotActive):
		status, apiErr = http.StatusUnprocessableEntity, APIError{Code: "section_not_active", Message: err.Error()}
	case errors.Is(err, service.ErrCrossSchoolStudent):
		status, apiErr = http.StatusForbidden, APIError{Code: "cross_school_student", Message: err.Error()}
	case errors.Is(err, service.ErrDuplicateParticipant):
		status, apiErr = http.StatusBadRequest, APIError{Code: "duplicate_participant", Message: err.Error()}
	case errors.Is(err, service.ErrEmptySelector):
		status, apiErr = http.StatusBadRequest, APIError{Code: "invalid_request", Message: err.Error()}
	case errors.Is(err, service.ErrZeroNetNewParticipants):
		status, apiErr = http.StatusUnprocessableEntity, APIError{Code: "zero_net_new", Message: err.Error()}
	case errors.Is(err, service.ErrExamNotOrderable):
		status, apiErr = http.StatusNotFound, APIError{Code: "exam_not_orderable", Message: err.Error()}
	case errors.Is(err, service.ErrInvalidGrantStudent):
		status, apiErr = http.StatusUnprocessableEntity, APIError{Code: "invalid_grant_student", Message: err.Error()}
	case errors.Is(err, service.ErrShippingRequired):
		status, apiErr = http.StatusBadRequest, APIError{Code: "shipping_required", Message: err.Error()}
	case errors.Is(err, service.ErrAgreementNotAccepted):
		status, apiErr = http.StatusBadRequest, APIError{Code: "agreement_not_accepted", Message: err.Error()}
	case errors.Is(err, service.ErrInvalidCourierSelection):
		status, apiErr = http.StatusUnprocessableEntity, APIError{Code: "invalid_courier_selection", Message: err.Error()}
	case errors.Is(err, service.ErrBiodataIncomplete):
		status, apiErr = http.StatusUnprocessableEntity, APIError{Code: "biodata_incomplete", Message: err.Error()}
		var bioErr *service.BiodataIncompleteError
		if errors.As(err, &bioErr) {
			apiErr.Details = map[string]any{"missing_fields": bioErr.Missing}
		}
	case errors.Is(err, service.ErrShippingRouteUnserved):
		status, apiErr = http.StatusUnprocessableEntity, APIError{Code: "shipping_route_unserved", Message: "no carrier serves this shipping destination"}
	case errors.Is(err, service.ErrShippingTemporarilyUnavailable):
		status, apiErr = http.StatusServiceUnavailable, APIError{Code: "shipping_temporarily_unavailable", Message: "shipping quotes are temporarily unavailable"}
	case errors.Is(err, service.ErrShippingUnavailable):
		status, apiErr = http.StatusServiceUnavailable, APIError{Code: "shipping_unavailable", Message: "shipping is not available right now"}
	case errors.Is(err, service.ErrProductRelationsLocked):
		status, apiErr = http.StatusConflict, APIError{Code: "product_relations_locked", Message: err.Error()}
	case errors.Is(err, service.ErrDigitalTargetConflict):
		status, apiErr = http.StatusConflict, APIError{Code: "digital_target_conflict", Message: err.Error()}
		var conflictErr *service.DigitalTargetConflictError
		if errors.As(err, &conflictErr) {
			apiErr.Details = map[string]any{"conflicts": conflictErr.Conflicts}
		}
	case errors.Is(err, service.ErrDigitalProductNoTargets):
		status, apiErr = http.StatusConflict, APIError{Code: "digital_product_unavailable", Message: err.Error()}
	case errors.Is(err, service.ErrDigitalQtyLimit):
		status, apiErr = http.StatusBadRequest, APIError{Code: "invalid_qty", Message: err.Error()}
	case errors.Is(err, service.ErrInvalidQty):
		status, apiErr = http.StatusBadRequest, APIError{Code: "invalid_qty", Message: err.Error()}
	case errors.Is(err, service.ErrIncompleteSchedule):
		status, apiErr = http.StatusBadRequest, APIError{Code: "incomplete_schedule", Message: err.Error()}
	case errors.Is(err, service.ErrNoBiteshipBooking):
		status, apiErr = http.StatusUnprocessableEntity, APIError{Code: "no_biteship_booking", Message: err.Error()}
	case errors.Is(err, service.ErrNoCarrierCode):
		status, apiErr = http.StatusUnprocessableEntity, APIError{Code: "no_carrier_code", Message: err.Error()}
	case errors.Is(err, service.ErrOrderNotShippable):
		status, apiErr = http.StatusConflict, APIError{Code: "order_not_shippable", Message: err.Error()}
	case errors.Is(err, service.ErrOrderNotRefundable):
		status, apiErr = http.StatusConflict, APIError{Code: "order_not_refundable", Message: err.Error()}
	case errors.Is(err, service.ErrPaymentSessionUnavailable):
		status, apiErr = http.StatusConflict, APIError{Code: "payment_session_unavailable", Message: err.Error()}
	case errors.Is(err, service.ErrPaymentExpired):
		status, apiErr = http.StatusConflict, APIError{Code: "payment_expired", Message: err.Error()}
	case errors.Is(err, service.ErrPaymentDeadlineTooClose):
		status, apiErr = http.StatusConflict, APIError{Code: "payment_deadline_too_close", Message: err.Error()}
	case errors.Is(err, service.ErrOrderNotPayable):
		status, apiErr = http.StatusConflict, APIError{Code: "order_not_payable", Message: err.Error()}
	case errors.Is(err, service.ErrInvalidLabelRequest):
		status, apiErr = http.StatusBadRequest, APIError{Code: "invalid_request", Message: err.Error()}
	case errors.Is(err, service.ErrLabelsNotPrintable):
		var conflict *service.LabelsNotPrintableError
		apiErr = APIError{Code: "labels_not_printable", Message: err.Error()}
		if errors.As(err, &conflict) {
			apiErr.Details = conflict.Details
		}
		status = http.StatusConflict
	case errors.Is(err, service.ErrNoTrackingNumber):
		status, apiErr = http.StatusUnprocessableEntity, APIError{Code: "no_tracking_number", Message: err.Error()}
	case errors.Is(err, service.ErrMissingGatewayRef):
		status, apiErr = http.StatusUnprocessableEntity, APIError{Code: "missing_gateway_ref", Message: err.Error()}
	case errors.Is(err, repository.ErrInvalidCursor):
		status, apiErr = http.StatusBadRequest, APIError{Code: "invalid_cursor", Message: err.Error()}
	case errors.Is(err, service.ErrAffiliateNotFound), errors.Is(err, service.ErrAffiliateProfileNotFound):
		status, apiErr = http.StatusNotFound, APIError{Code: "affiliate_not_found", Message: err.Error()}
	case errors.Is(err, service.ErrAffiliateProgramOff):
		status, apiErr = http.StatusForbidden, APIError{Code: "affiliate_program_off", Message: err.Error()}
	case errors.Is(err, service.ErrAffiliateSelfAdjustment):
		status, apiErr = http.StatusForbidden, APIError{Code: "affiliate_self_adjustment", Message: err.Error()}
	case errors.Is(err, service.ErrAffiliateBankMissing):
		status, apiErr = http.StatusConflict, APIError{Code: "affiliate_bank_missing", Message: err.Error()}
	case errors.Is(err, service.ErrAffiliatePayoutBelowMin):
		status, apiErr = http.StatusConflict, APIError{Code: "affiliate_payout_below_min", Message: err.Error()}
	case errors.Is(err, service.ErrAffiliatePayoutInFlight):
		status, apiErr = http.StatusConflict, APIError{Code: "affiliate_payout_in_flight", Message: err.Error()}
	case errors.Is(err, service.ErrAffiliateNotActive),
		errors.Is(err, service.ErrAffiliateNotPending),
		errors.Is(err, service.ErrAffiliatePayoutNotDecidable):
		status, apiErr = http.StatusConflict, APIError{Code: "affiliate_state_conflict", Message: err.Error()}
	case errors.Is(err, service.ErrAffiliateInvalidDecision),
		errors.Is(err, service.ErrAffiliateRejectReasonRequired),
		errors.Is(err, service.ErrAffiliateInvalidStatus),
		errors.Is(err, service.ErrAffiliateReasonRequired),
		errors.Is(err, service.ErrAffiliateInvalidLevel),
		errors.Is(err, service.ErrAffiliateAdjustmentInvalid),
		errors.Is(err, service.ErrAffiliatePayoutAmountInvalid),
		errors.Is(err, service.ErrAffiliatePayoutInvalid),
		errors.Is(err, service.ErrAffiliateJobUnknownScope),
		errors.Is(err, service.ErrAffiliateJobInvalidQuarter):
		status, apiErr = http.StatusBadRequest, APIError{Code: "invalid_request", Message: err.Error()}
	case errors.Is(err, service.ErrAffiliateInvalidTransition):
		status, apiErr = http.StatusConflict, APIError{Code: "affiliate_state_conflict", Message: err.Error()}
	case errors.Is(err, service.ErrAffiliateSettingsIncomplete):
		status, apiErr = http.StatusUnprocessableEntity, APIError{Code: "affiliate_settings_incomplete", Message: err.Error()}
		var incompleteErr *service.AffiliateSettingsIncompleteError
		if errors.As(err, &incompleteErr) {
			apiErr.Details = map[string]any{"missing": incompleteErr.Missing}
		}
	case errors.Is(err, service.ErrPartnerRegistrationClosed):
		status, apiErr = http.StatusForbidden, APIError{Code: "partner_registration_closed", Message: err.Error()}
	case errors.Is(err, service.ErrAffiliateInvalidProgram):
		status, apiErr = http.StatusBadRequest, APIError{Code: "invalid_request", Message: err.Error()}
	case errors.Is(err, service.ErrStudentAlreadyActivated):
		status, apiErr = http.StatusConflict, APIError{Code: "student_already_activated", Message: err.Error()}
	case errors.Is(err, service.ErrAffiliatorNotApproved):
		status, apiErr = http.StatusConflict, APIError{Code: "affiliate_state_conflict", Message: err.Error()}
	case errors.Is(err, service.ErrAffiliatorNotPartner):
		status, apiErr = http.StatusConflict, APIError{Code: "affiliator_not_partner", Message: err.Error()}
	case errors.Is(err, service.ErrAffiliateRegistrationClosed):
		status, apiErr = http.StatusForbidden, APIError{Code: "affiliate_registration_closed", Message: err.Error()}
	case errors.Is(err, service.ErrAffiliateTermsRequired), errors.Is(err, service.ErrAffiliatePhoneRequired), errors.Is(err, service.ErrAffiliateBulkTooLarge):
		status, apiErr = http.StatusBadRequest, APIError{Code: "invalid_request", Message: err.Error()}
	case errors.Is(err, service.ErrAffiliateCodeGenerationExhausted):
		status, apiErr = http.StatusServiceUnavailable, APIError{Code: "affiliate_code_unavailable", Message: err.Error()}
	default:
		slog.Error("unhandled service error", "method", c.Request().Method, "uri", c.Request().RequestURI, "err", err)
		status, apiErr = http.StatusInternalServerError, APIError{Code: "internal_error", Message: "internal server error"}
	}
	return c.JSON(status, apiErr)
}

func badRequest(c echo.Context, msg string) error {
	return c.JSON(http.StatusBadRequest, APIError{Code: "invalid_request", Message: msg})
}
