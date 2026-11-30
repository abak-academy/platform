package server

import (
	"akademi-bimbel/internal/handler"
	"akademi-bimbel/internal/infra"
	"akademi-bimbel/internal/service"
	"github.com/labstack/echo/v4"
)

func registerRoutes(e *echo.Echo, h *handler.Handler, svc *service.Service, jwtSigner *infra.JWTSigner) {
	v1 := e.Group("/api/v1")
	v1.GET("/health", h.Health)

	auth := v1.Group("/auth")
	auth.POST("/register", h.Register)
	auth.POST("/affiliators/register", h.RegisterAffiliator, handler.AffiliateRateLimiter())
	auth.POST("/login", h.Login, handler.LoginRateLimiter())
	auth.POST("/google", h.GoogleLogin)
	auth.POST("/otp/send", h.SendOTP)
	auth.POST("/otp/verify", h.VerifyOTP)
	auth.POST("/refresh", h.Refresh)
	auth.POST("/logout", h.Logout, handler.JWTMiddleware(svc, jwtSigner))
	auth.POST("/password/forgot", h.ForgotPassword)
	auth.POST("/password/reset", h.ResetPassword)
	auth.PATCH("/password/change", h.ChangePassword, handler.JWTMiddleware(svc, jwtSigner))
	auth.GET("/me", h.Me, handler.JWTMiddleware(svc, jwtSigner))
	auth.PATCH("/photo", h.UpdatePhoto, handler.JWTMiddleware(svc, jwtSigner))
	auth.PATCH("/avatar", h.UpdateAvatarIndex, handler.JWTMiddleware(svc, jwtSigner))

	// Student product routes
	products := v1.Group("/products")
	products.GET("", h.ListProducts)
	products.GET("/:id", h.GetProduct)
	products.GET("/:id/reviews", h.ListProductReviews)
	products.GET("/:id/reviews/mine", h.GetMyProductReview, handler.JWTMiddleware(svc, jwtSigner), handler.ForbidRoles(service.RoleAffiliator))
	products.PUT("/:id/reviews/mine", h.UpsertMyProductReview, handler.JWTMiddleware(svc, jwtSigner), handler.ForbidRoles(service.RoleAffiliator))

	// Student product grouping routes — list only; browsing a grouping's
	// products goes through GET /products?grouping_id= instead of a dedicated
	// detail read, so the /catalog grid stays the one place to view them.
	productGroupings := v1.Group("/product-groupings")
	productGroupings.GET("", h.ListProductGroupings)

	v1.GET("/event-series", h.ListEventSeries)
	v1.GET("/event-series/:slug", h.GetEventSeries)
	v1.GET("/testimonials", h.ListTestimonials)

	// Admin product routes
	admin := v1.Group("/admin")
	admin.Use(handler.JWTMiddleware(svc, jwtSigner))

	adminProducts := admin.Group("/products")
	adminProducts.GET("", h.AdminListProducts)
	adminProducts.POST("", h.AdminCreateProduct)
	adminProducts.GET("/:id", h.AdminGetProduct)
	adminProducts.PATCH("/:id", h.AdminUpdateProduct)
	adminProducts.PUT("/:id/relations", h.AdminUpdateProductRelations, handler.RBACMiddleware("product-relations:write"))
	adminProducts.POST("/:id/publish", h.AdminPublishProduct)
	adminProducts.DELETE("/:id", h.AdminDeleteProduct)

	// Admin course CRUD
	adminCourses := admin.Group("/courses")
	adminCourses.GET("", h.AdminListCourses)
	adminCourses.POST("", h.AdminCreateCourse)
	adminCourses.GET("/:id", h.AdminGetCourse)
	adminCourses.PATCH("/:id", h.AdminUpdateCourse)
	adminCourses.DELETE("/:id", h.AdminDeleteCourse)

	// Admin section routes (re-keyed from product to course)
	adminSections := admin.Group("/courses/:id/sections")
	adminSections.GET("", h.AdminListSections)
	adminSections.POST("", h.AdminCreateSection)
	adminSections.PUT("/:sId", h.AdminUpdateSection)
	adminSections.DELETE("/:sId", h.AdminDeleteSection)
	adminSections.PATCH("/reorder", h.AdminReorderSections)

	// Admin lesson routes (re-keyed from product to course)
	adminLessons := admin.Group("/courses/:id/sections/:sId/lessons")
	adminLessons.POST("", h.AdminCreateLesson)
	adminLessons.PUT("/:lId", h.AdminUpdateLesson)
	adminLessons.DELETE("/:lId", h.AdminDeleteLesson)
	adminLessons.PATCH("/reorder", h.AdminReorderLessons)

	// Student order routes
	orders := v1.Group("/orders")
	orders.Use(handler.JWTMiddleware(svc, jwtSigner))
	orders.Use(handler.ForbidRoles(service.RoleAffiliator))
	orders.POST("", h.MintCart)
	orders.GET("", h.GetOrders)
	orders.GET("/:id", h.GetOrder)
	orders.POST("/:id/items", h.AddItem)
	orders.DELETE("/:id/items/:itemId", h.RemoveItem)
	orders.PATCH("/:id/items/:itemId", h.UpdateItemQty)
	orders.PATCH("/:id", h.PatchCart)
	orders.POST("/:id/checkout", h.Checkout)
	orders.POST("/:id/retry", h.RetryPayment)

	// Shipping and promo routes
	shipping := v1.Group("/orders/shipping")
	shipping.POST("", h.GetShipping, handler.ShippingQuoteRateLimiter())

	promo := v1.Group("/promo-codes")
	promo.POST("/validate", h.ValidatePromo)

	// Active public promo listing — sibling group, same prefix, so JWT auth
	// here does not leak onto the anonymous /promo-codes/validate route above.
	promoAuth := v1.Group("/promo-codes")
	promoAuth.Use(handler.JWTMiddleware(svc, jwtSigner))
	promoAuth.GET("/active", h.ListActivePublicPromos)

	// Payment webhook route (no auth, uses HMAC signature)
	webhooks := v1.Group("/webhooks")
	webhooks.POST("/payment", h.HandlePaymentWebhook)
	// Shipping webhook route (no auth by route; gated by HandleShippingWebhook's
	// constant-time X-Biteship-Signature check, which fails closed).
	webhooks.POST("/shipping", h.HandleShippingWebhook)

	// Public config (client key is safe to expose)
	v1.GET("/config/payment-client-key", h.GetPaymentClientKey)

	// Public school search
	v1.GET("/schools", h.ListSchools)

	// School hydration is authenticated because it can return inactive school details.
	schoolAuth := v1.Group("/schools")
	schoolAuth.Use(handler.JWTMiddleware(svc, jwtSigner))
	schoolAuth.GET("/:id", h.GetSchool)

	// Public region reference data (no auth, mirrors GET /schools)
	v1.GET("/provinces", h.ListProvinces)
	v1.GET("/provinces/:id/cities", h.ListCitiesByProvince)
	v1.GET("/cities/:id/districts", h.ListDistrictsByCity)

	// Avatar read-proxy (no auth; service restricts to the avatars/ prefix)
	v1.GET("/files/*", h.ServeFile)

	// Upload presign (authenticated)
	uploads := v1.Group("/uploads")
	uploads.Use(handler.JWTMiddleware(svc, jwtSigner))
	uploads.POST("/presign", h.GeneratePresignUploadURL)

	// Student profile routes
	students := v1.Group("/students")
	students.Use(handler.JWTMiddleware(svc, jwtSigner))
	students.Use(handler.StudentOnlyMiddleware())
	students.GET("/dashboard", h.StudentDashboard)
	students.GET("/profile", h.StudentProfile)
	students.PATCH("/profile", h.StudentUpdateProfile)
	students.PATCH("/photo", h.UpdatePhoto)

	// Student course routes
	studentCourses := v1.Group("/courses")
	studentCourses.Use(handler.JWTMiddleware(svc, jwtSigner))
	studentCourses.GET("", h.StudentListCourses)
	studentCourses.GET("/:id", h.StudentGetCourse)
	studentCourses.POST("/:id/lessons/:lId/complete", h.StudentMarkLessonComplete)
	studentCourses.GET("/:id/progress", h.StudentCourseProgress)

	// Student exam routes (registrations + card download)
	exam := v1.Group("/exam")
	exam.Use(handler.JWTMiddleware(svc, jwtSigner))
	exam.GET("/registrations", h.StudentListRegistrations)
	exam.GET("/registrations/:id", h.StudentGetRegistration)
	exam.GET("/registrations/:id/card", h.StudentGetExamCard)
	exam.POST("/checkin", h.StudentCheckIn)
	exam.POST("/sessions", h.StudentStartSession)
	exam.GET("/sessions/:id", h.StudentReconnectSession)
	exam.PATCH("/sessions/:id/answers", h.StudentSaveAnswers)
	exam.POST("/sessions/:id/submit", h.StudentSubmitSession)
	exam.POST("/sessions/:id/sections/:testId/advance", h.StudentAdvanceSection)
	exam.POST("/sessions/:id/violations", h.StudentLogViolation)
	exam.GET("/sessions/:id/result", h.StudentGetSessionResult)
	exam.GET("/sessions/:id/leaderboard", h.StudentGetSessionLeaderboard)

	// Admin session routes (exam proctoring)
	adminSessions := admin.Group("/sessions")
	adminSessions.Use(handler.RBACMiddleware("sessions:write"))
	adminSessions.POST("/:id/reopen", h.AdminReopenSession)
	adminSessions.POST("/:id/force-submit", h.AdminForceSubmitSession)
	adminSessions.GET("/:id/essays", h.AdminGetSessionEssays)
	adminSessions.POST("/:id/grade", h.AdminGradeEssay)

	// Admin session routes — read-only group (sibling, same path prefix)
	adminSessionsRead := admin.Group("/sessions")
	adminSessionsRead.Use(handler.RBACMiddleware("sessions:read"))
	adminSessionsRead.GET("/monitor", h.AdminGetSessionMonitor)
	adminSessionsRead.GET("/monitor/available", h.AdminListExamsForMonitor)
	adminSessionsRead.GET("/:id/violations", h.AdminGetSessionViolations)

	// Admin order routes
	adminOrders := admin.Group("/orders")
	adminOrders.Use(handler.RBACMiddleware("orders:write"))
	adminOrders.GET("", h.AdminListOrders)
	// Registered before /:id so "summary" is never read as an order id.
	adminOrders.GET("/summary", h.AdminOrdersSummary)
	adminOrders.GET("/unit-sales", h.AdminUnitSales)
	adminOrders.GET("/unit-sales/export", h.AdminUnitSalesExport)
	adminOrders.POST("/labels", h.AdminGetShippingLabels)
	adminOrders.GET("/:id", h.AdminGetOrder)
	adminOrders.GET("/:id/payment-proof", h.AdminGetPaymentProof)
	adminOrders.GET("/:id/refund-proof", h.AdminGetRefundProof)
	adminOrders.POST("/:id/confirm", h.AdminConfirmOrder)
	adminOrders.POST("/:id/ship", h.AdminShipOrder)
	adminOrders.POST("/:id/ship-manual", h.AdminShipOrderManual)
	adminOrders.GET("/:id/tracking", h.AdminGetOrderTracking)
	adminOrders.POST("/:id/shipment/refresh", h.AdminRefreshShipment)
	adminOrders.POST("/:id/shipment/cancel", h.AdminCancelShipment)
	adminOrders.GET("/:id/label", h.AdminGetShippingLabel)
	adminOrders.POST("/:id/complete", h.AdminCompleteOrder)
	adminOrders.POST("/:id/refund", h.AdminRefundOrder)
	adminOrders.POST("/:id/reconcile", h.AdminReconcileOrder)

	adminProductReviews := admin.Group("/product-reviews")
	adminProductReviews.Use(handler.RBACMiddleware("product-reviews:write"))
	adminProductReviews.GET("", h.AdminListProductReviews)
	adminProductReviews.PATCH("/:id", h.AdminSetProductReviewStatus)

	// Admin product grouping routes
	adminProductGroupings := admin.Group("/product-groupings")
	adminProductGroupings.Use(handler.RBACMiddleware("product-groupings:write"))
	adminProductGroupings.GET("", h.AdminListProductGroupings)
	adminProductGroupings.POST("", h.AdminCreateProductGrouping)
	adminProductGroupings.PATCH("/order", h.AdminReorderProductGroupings)
	adminProductGroupings.GET("/:id", h.AdminGetProductGrouping)
	adminProductGroupings.PATCH("/:id", h.AdminUpdateProductGrouping)
	adminProductGroupings.DELETE("/:id", h.AdminDeleteProductGrouping)
	adminProductGroupings.PUT("/:id/products", h.AdminSetGroupingProducts)

	// Admin testimonial routes
	adminTestimonials := admin.Group("/testimonials")
	adminTestimonials.Use(handler.RBACMiddleware("testimonials:write"))
	adminTestimonials.GET("", h.AdminListTestimonials)
	adminTestimonials.POST("", h.AdminCreateTestimonial)
	adminTestimonials.PATCH("/:id", h.AdminUpdateTestimonial)
	adminTestimonials.DELETE("/:id", h.AdminDeleteTestimonial)

	// Admin competition results (curated outside, uploaded per exam)
	competitionResults := handler.RBACMiddleware("competition-results:write")
	admin.GET("/exams/:id/competition-result", h.AdminGetCompetitionResult, competitionResults)
	admin.POST("/exams/:id/competition-result/presign", h.AdminPresignCompetitionResult, competitionResults)
	admin.POST("/exams/:id/competition-result/preview", h.AdminPreviewCompetitionResult, competitionResults)
	admin.POST("/exams/:id/competition-result/apply", h.AdminApplyCompetitionResult, competitionResults)
	admin.POST("/exams/:id/competition-result/publish", h.AdminPublishCompetitionResult, competitionResults)
	admin.POST("/exams/:id/competition-result/unpublish", h.AdminUnpublishCompetitionResult, competitionResults)
	admin.GET("/exams/:id/competition-result/results", h.AdminListCompetitionResultRows, competitionResults)
	admin.DELETE("/exams/:id/competition-result", h.AdminDeleteCompetitionResult, competitionResults)

	// Admin promo code routes
	adminPromos := admin.Group("/promo-codes")
	adminPromos.Use(handler.RBACMiddleware("promos:write"))
	adminPromos.GET("", h.AdminListPromoCodes)
	adminPromos.POST("", h.AdminCreatePromoCode)
	adminPromos.PUT("/:id", h.AdminUpdatePromoCode)
	adminPromos.DELETE("/:id", h.AdminDeletePromoCode)

	// Admin revenue and notification routes
	adminRevenue := admin.Group("/revenue")
	adminRevenue.Use(handler.RBACMiddleware("revenue:read"))
	adminRevenue.GET("", h.AdminGetRevenue)

	adminNotifs := admin.Group("/notifications")
	adminNotifs.Use(handler.RBACMiddleware("notifications:read"))
	adminNotifs.GET("", h.AdminListNotifications)
	adminNotifs.PATCH("/:id/read", h.AdminMarkNotificationRead)
	// Announcement CRUD + send
	adminNotifs.POST("/announcements", h.AdminCreateAnnouncement, handler.RBACMiddleware("notifications:write"))
	adminNotifs.GET("/announcements", h.AdminListAnnouncements, handler.RBACMiddleware("notifications:read"))
	adminNotifs.PATCH("/announcements/:id", h.AdminUpdateAnnouncement, handler.RBACMiddleware("notifications:write"))
	adminNotifs.DELETE("/announcements/:id", h.AdminDeleteAnnouncement, handler.RBACMiddleware("notifications:write"))
	adminNotifs.POST("/announcements/:id/send", h.AdminSendAnnouncement, handler.RBACMiddleware("notifications:write"))

	// Admin school routes: create-oriented endpoints accept schools:create — held by
	// admin_exam/admin_store — as well as super_admin's blanket "*".
	adminSchoolsCreate := admin.Group("/schools")
	adminSchoolsCreate.Use(handler.RBACMiddleware("schools:create"))
	adminSchoolsCreate.POST("", h.AdminCreateSchool)
	adminSchoolsCreate.POST("/bulk/presign", h.AdminPresignSchoolBulkUpload)
	adminSchoolsCreate.POST("/bulk", h.AdminBulkImportSchools)

	// Update and status-change stay schools:write-only; admin_exam/admin_store may
	// only create schools, never edit or deactivate them.
	adminSchoolsWrite := admin.Group("/schools")
	adminSchoolsWrite.Use(handler.RBACMiddleware("schools:write"))
	adminSchoolsWrite.PUT("/:id", h.AdminUpdateSchool)
	adminSchoolsWrite.PATCH("/:id", h.AdminChangeSchoolStatus)

	// Sibling group, not a sub-route of the groups above: schools:write/schools:create
	// would lock out admin_exam, which only reads the list and options for its school
	// filters and pickers.
	adminSchoolsRead := admin.Group("/schools")
	adminSchoolsRead.Use(handler.RBACMiddleware("schools:read"))
	adminSchoolsRead.GET("", h.AdminListSchools)
	adminSchoolsRead.GET("/options", h.AdminListSchoolOptions)

	// Admin student routes (row-scoped via JWT schoolID)
	adminStudents := admin.Group("/students")
	adminStudents.Use(handler.RBACMiddleware("students:*"))
	adminStudents.GET("", h.AdminListStudents)
	adminStudents.POST("", h.AdminRegisterStudent)
	adminStudents.PATCH("/:id/password", h.AdminSetStudentPassword, handler.RBACMiddleware("student-passwords:write"))
	adminStudents.PATCH("/:id", h.AdminChangeStudentStatus)
	adminStudents.GET("/:id/credentials", h.AdminGetStudentCredentials)
	adminStudents.POST("/bulk/presign", h.AdminPresignStudentBulkUpload)
	adminStudents.POST("/bulk", h.AdminBulkImportStudents)
	adminStudents.POST("/bulk/credentials", h.AdminBulkReissueCredentials)

	// Admin results routes (school-scoped exam results)
	adminResults := admin.Group("/results")
	adminResults.Use(handler.RBACMiddleware("results:read"))
	adminResults.GET("", h.AdminListResults)
	adminResults.GET("/export", h.AdminExportResults)
	adminResults.GET("/:session_id", h.AdminGetResultDetail)

	// Admin job routes (JWT-only; any authenticated user may poll their own job)
	adminJobs := admin.Group("/jobs")
	adminJobs.GET("/:id", h.AdminGetJob)

	// Admin exam routes (Tests + Questions)
	adminTests := admin.Group("/tests")
	adminTests.Use(handler.RBACMiddleware("tests:*"))
	adminTests.GET("", h.AdminListTests)
	adminTests.POST("", h.AdminCreateTest)
	adminTests.GET("/:id", h.AdminGetTest)
	adminTests.PATCH("/:id", h.AdminUpdateTest)
	adminTests.DELETE("/:id", h.AdminDeleteTest)
	adminTests.GET("/:id/questions", h.AdminListQuestions)
	adminTests.POST("/:id/questions", h.AdminCreateQuestion)
	adminTests.POST("/:id/questions/attach", h.AdminAttachQuestions)
	adminTests.DELETE("/:id/questions/:questionId", h.AdminDetachQuestion)
	adminTests.PUT("/:id/questions/order", h.AdminReorderTestQuestions)

	adminQuestions := admin.Group("/questions")
	adminQuestions.Use(handler.RBACMiddleware("questions:*"))
	adminQuestions.GET("", h.AdminListBankQuestions)
	adminQuestions.GET("/import-template", h.AdminGetQuestionImportTemplate)
	adminQuestions.POST("", h.AdminCreateBankQuestion)
	adminQuestions.POST("/import", h.AdminImportQuestions)
	adminQuestions.PATCH("/:id", h.AdminUpdateQuestion)
	adminQuestions.DELETE("/:id", h.AdminDeleteQuestion)

	// Admin topic routes (curated subject/name pairs for the question bank)
	adminTopics := admin.Group("/topics")
	adminTopics.Use(handler.RBACMiddleware("questions:*"))
	adminTopics.GET("", h.AdminListTopics)
	adminTopics.POST("", h.AdminCreateTopic)
	adminTopics.PATCH("/:id", h.AdminUpdateTopic)
	adminTopics.DELETE("/:id", h.AdminDeleteTopic)

	// Admin exam package routes. Selling an exam (price/status/publish) goes through
	// the generic /admin/products flow (exam_ids attach), not a route here — mirrors
	// how course-type products work.
	adminExams := admin.Group("/exams")
	adminExams.Use(handler.RBACMiddleware("products(exam):write"))
	adminExams.POST("", h.AdminCreateExam)
	adminExams.PATCH("/:id", h.AdminUpdateExam)
	adminExams.PUT("/:id/tests", h.AdminReplaceExamTests)
	adminExams.GET("/:id/grading", h.AdminListGradingSessions)
	adminExams.GET("/:id/leaderboard", h.AdminGetExamLeaderboard)
	adminExams.GET("/:id/analytics", h.AdminGetExamAnalytics)
	adminExams.POST("/:id/certificate-preview", h.AdminGetExamCertificatePreview)
	adminExams.GET("/:id/certificate-design", h.AdminGetExamCertificateDesign)
	adminExams.PUT("/:id/certificate-design", h.AdminUpdateExamCertificateDesign)
	adminExams.PATCH("/:id/certificate-enabled", h.AdminSetExamCertificateEnabled)
	adminExams.PATCH("/:id/card-enabled", h.AdminSetExamCardEnabled)
	adminExams.POST("/:id/certificate-assets/presign", h.AdminPresignExamCertificateAsset)

	// Admin exam routes — read-only group (sibling, same path prefix). admin_school
	// needs list/detail to use the Registrations tab on the exam detail page, but
	// not the content-management sub-resources above (those stay write-gated).
	adminExamsRead := admin.Group("/exams")
	adminExamsRead.Use(handler.RBACMiddleware("products(exam):read"))
	adminExamsRead.GET("", h.AdminListExams)
	adminExamsRead.GET("/registrant-diversity", h.AdminListExamRegistrantDiversity)
	adminExamsRead.GET("/registrant-diversity/summary", h.AdminExamRegistrantDiversitySummary)
	adminExamsRead.GET("/:id", h.AdminGetExam)
	adminExamsRead.GET("/:id/registrations", h.AdminListExamRegistrations)
	adminExamsRead.GET("/:id/registrations/counts", h.AdminExamRegistrationCounts)
	adminExamsRead.GET("/:id/registrations/export", h.AdminExportExamRegistrations)

	// Admin exam results workspace (Issue 124) — super_admin and admin_exam.
	// "results-workspace:read" is claimed by no other role, so RBACMiddleware
	// rejects everyone else with 403 (mirrors the adminSystem group's
	// "system:admin" idiom).
	adminResultsWorkspace := admin.Group("/exams")
	adminResultsWorkspace.Use(handler.RBACMiddleware("results-workspace:read"))
	adminResultsWorkspace.GET("/:id/results-workspace", h.AdminGetExamResultsWorkspace)
	adminResultsWorkspace.GET("/:id/results-workspace/:registration_id/attempts", h.AdminGetResultsWorkspaceAttempts)
	adminResultsWorkspace.GET("/:id/results-workspace/sessions/:session_id", h.AdminGetResultsWorkspaceResultDetail)

	// Admin student-view preview of an exam — super_admin and admin_exam via
	// their own capability so it does not move with results-workspace:read.
	adminExamPreview := admin.Group("/exams")
	adminExamPreview.Use(handler.RBACMiddleware("exam-preview:read"))
	adminExamPreview.GET("/:id/preview", h.AdminPreviewExam)

	// Admin upload routes (image + audio presigning)
	adminUploads := admin.Group("/uploads")
	adminUploads.Use(handler.RBACMiddleware("uploads:write"))
	adminUploads.POST("/image", h.AdminUploadImage)
	adminUploads.POST("/audio", h.AdminUploadAudio)

	// Admin exam grant routes (super_admin and admin_exam). The bulk CSV routes
	// need "exam-grants-bulk:write" on top, which only super_admin's "*" satisfies.
	adminExamGrants := admin.Group("/exam-grants")
	adminExamGrants.Use(handler.RBACMiddleware("exam-grants:write"))
	adminExamGrants.POST("", h.AdminGrantExamAccess)
	adminExamGrants.POST("/revoke", h.AdminRevokeExamAccess)
	adminExamGrants.GET("/students/search", h.AdminSearchGrantStudents)
	adminExamGrants.POST("/bulk/presign", h.AdminPresignExamGrantBulkUpload, handler.RBACMiddleware("exam-grants-bulk:write"))
	adminExamGrants.POST("/bulk", h.AdminEnqueueExamGrantBulk, handler.RBACMiddleware("exam-grants-bulk:write"))
	adminExamGrants.POST("/revoke/bulk/presign", h.AdminPresignExamRevokeBulkUpload, handler.RBACMiddleware("exam-grants-bulk:write"))
	adminExamGrants.POST("/revoke/bulk", h.AdminEnqueueExamRevokeBulk, handler.RBACMiddleware("exam-grants-bulk:write"))

	// Admin bulk-exam-order routes (FR-BULK-01..07). admin_school +
	// super_admin + admin_store may all order exams; capability is
	// "bulk-exam-orders:write".
	adminBulkExamOrders := admin.Group("/bulk-exam-orders")
	adminBulkExamOrders.Use(handler.RBACMiddleware("bulk-exam-orders:write"))
	adminBulkExamOrders.GET("/exams", h.AdminListOrderableExams)
	adminBulkExamOrders.POST("/preview", h.AdminPreviewBulkOrder)
	adminBulkExamOrders.POST("", h.AdminCreateBulkOrder)
	adminBulkExamOrders.POST("/:id/checkout", h.AdminCheckoutBulkOrder)

	// Admin system routes (super_admin only)
	adminSystem := admin.Group("/system")
	adminSystem.Use(handler.RBACMiddleware("system:admin"))
	adminSystem.GET("/accounts", h.AdminListAccounts)
	adminSystem.POST("/accounts", h.AdminCreateAccount)
	adminSystem.PATCH("/accounts/:id/role", h.AdminChangeAccountRole)
	adminSystem.PATCH("/accounts/:id/status", h.AdminChangeAccountStatus)
	adminSystem.POST("/accounts/:id/reset-password", h.AdminResetAccountPassword)
	adminSystem.GET("/audit", h.AdminListAuditLog)
	adminSystem.GET("/config", h.AdminGetSystemConfig)
	adminSystem.PUT("/config", h.AdminUpdateSystemConfig)

	// Super-admin dashboard — one request for the whole page. revenue:read is
	// the same capability the page checks client-side, which keeps admin_store
	// out per the 2026-08-04 revenue split.
	adminDashboard := admin.Group("/dashboard")
	adminDashboard.Use(handler.RBACMiddleware("revenue:read"))
	adminDashboard.GET("", h.AdminDashboard)

	// Sibling group, not a sub-route of adminDashboard — a sub-route would
	// inherit revenue:read and lock out admin_exam, the role this is for.
	adminExamDashboard := admin.Group("/dashboard")
	adminExamDashboard.Use(handler.RBACMiddleware("sessions:read"))
	adminExamDashboard.GET("/exam", h.AdminExamDashboard)

	adminSchoolDashboard := admin.Group("/dashboard")
	adminSchoolDashboard.Use(handler.RBACMiddleware("students:read"))
	adminSchoolDashboard.GET("/school", h.AdminSchoolDashboard)

	affiliates := v1.Group("/affiliates")
	affiliates.GET("/public/validate", h.AffiliateValidateCode, handler.AffiliateRateLimiter())
	affiliates.GET("/public/status", h.AffiliateProgramStatus, handler.AffiliateRateLimiter())

	affiliatesMe := v1.Group("/affiliates/me")
	affiliatesMe.Use(handler.JWTMiddleware(svc, jwtSigner))
	affiliatesMe.Use(handler.AffiliatorOnlyMiddleware())
	affiliatesMe.Use(handler.AffiliateGate(svc))
	affiliatesMe.GET("", h.AffiliateMe)
	affiliatesMe.PATCH("/bank", h.AffiliateMeUpdateBank)
	affiliatesMe.GET("/bindings", h.AffiliateMeBindings)
	affiliatesMe.GET("/commissions", h.AffiliateMeCommissions)
	affiliatesMe.GET("/ledger", h.AffiliateMeLedger)
	affiliatesMe.GET("/payouts", h.AffiliateMePayouts)
	affiliatesMe.POST("/payouts", h.AffiliateMeRequestPayout)
	affiliatesMe.GET("/adjustments", h.AffiliateMeAdjustments)
	affiliatesMe.GET("/stats", h.AffiliateMeStats)
	affiliatesMe.GET("/promos", h.AffiliateMePromos)

	partnersMe := v1.Group("/partners/me")
	partnersMe.Use(handler.JWTMiddleware(svc, jwtSigner))
	partnersMe.Use(handler.PartnerGate(svc))
	partnersMe.GET("", h.PartnerMe)
	partnersMe.GET("/dashboard", h.PartnerDashboard)
	partnersMe.GET("/orders", h.PartnerListOrders)
	partnersMe.POST("/orders", h.PartnerCreateOrder)
	partnersMe.POST("/orders/preview", h.PartnerPreviewOrder)
	partnersMe.GET("/orders/:id", h.PartnerGetOrder)
	partnersMe.POST("/orders/:id/checkout", h.PartnerCheckoutOrder)
	partnersMe.POST("/orders/:id/retry", h.PartnerRetryOrder)
	partnersMe.GET("/products", h.PartnerListProducts)
	partnersMe.GET("/vouchers", h.PartnerListVouchers)
	partnersMe.GET("/schools", h.PartnerListSchools)
	partnersMe.GET("/students", h.PartnerListStudents)
	partnersMe.POST("/students", h.PartnerRegisterStudent)
	partnersMe.POST("/students/bulk/presign", h.PartnerPresignStudentBulkUpload)
	partnersMe.POST("/students/bulk", h.PartnerBulkImportStudents)
	partnersMe.POST("/students/:id/credentials", h.PartnerReissueStudentCredentials)
	partnersMe.GET("/jobs/:id", h.PartnerGetJob)

	admin.GET("/products/:id/partner-access", h.AdminGetProductPartnerAccess, handler.RBACMiddleware("affiliates:*"))
	admin.PUT("/products/:id/partner-access", h.AdminSetProductPartnerAccess, handler.RBACMiddleware("affiliates:*"))

	adminPartnerSettings := admin.Group("/partner-settings")
	adminPartnerSettings.Use(handler.RBACMiddleware("affiliates:*"))
	adminPartnerSettings.PUT("/program", h.AdminSetPartnerProgram)

	adminAffiliates := admin.Group("/affiliates")
	adminAffiliates.Use(handler.RBACMiddleware("affiliates:*"))
	adminAffiliates.GET("", h.AdminListAffiliates)
	adminAffiliates.GET("/export", h.AdminAffiliatorsExport)
	adminAffiliates.POST("", h.AdminCreateAffiliator)
	adminAffiliates.POST("/bulk", h.AdminBulkCreateAffiliators)
	adminAffiliates.GET("/:id", h.AdminGetAffiliate)
	adminAffiliates.POST("/:id/approval", h.AdminDecideAffiliateApproval)
	adminAffiliates.POST("/:id/programs", h.AdminAddAffiliatorProgram)
	adminAffiliates.PUT("/:id/partner/schools", h.AdminSetPartnerSchools)
	adminAffiliates.PATCH("/:id/status", h.AdminChangeAffiliateStatus)
	adminAffiliates.POST("/:id/level", h.AdminChangeAffiliateLevel)
	adminAffiliates.POST("/:id/adjustments", h.AdminCreateAffiliateAdjustment)
	adminAffiliates.GET("/:id/adjustments", h.AdminListAffiliateAdjustments)
	adminAffiliates.GET("/:id/commissions", h.AdminListAffiliateCommissions)
	adminAffiliates.GET("/:id/commissions/export", h.AdminAffiliateCommissionsExport)

	adminAffiliatePayouts := admin.Group("/affiliate-payouts")
	adminAffiliatePayouts.Use(handler.RBACMiddleware("affiliates:*"))
	adminAffiliatePayouts.GET("", h.AdminListAffiliatePayouts)
	adminAffiliatePayouts.GET("/export", h.AdminAffiliatePayoutsExport)
	adminAffiliatePayouts.POST("/:id/decide", h.AdminDecideAffiliatePayout)
	adminAffiliatePayouts.POST("/:id/process", h.AdminProcessAffiliatePayout)

	adminAffiliateSettings := admin.Group("/affiliate-settings")
	adminAffiliateSettings.Use(handler.RBACMiddleware("affiliates:*"))
	adminAffiliateSettings.GET("", h.AdminGetAffiliateSettings)
	adminAffiliateSettings.PUT("", h.AdminUpdateAffiliateSettings)
	adminAffiliateSettings.PUT("/program", h.AdminSetAffiliateProgram)

	adminAffiliateOverrides := admin.Group("/affiliate-product-overrides")
	adminAffiliateOverrides.Use(handler.RBACMiddleware("affiliates:*"))
	adminAffiliateOverrides.GET("", h.AdminListAffiliateOverrides)
	adminAffiliateOverrides.GET("/products", h.AdminSearchAffiliateOverrideProducts)
	adminAffiliateOverrides.PUT("/:product_id", h.AdminUpsertAffiliateOverride)
	adminAffiliateOverrides.DELETE("/:product_id", h.AdminDeleteAffiliateOverride)

	adminAffiliateReports := admin.Group("/affiliate-reports")
	adminAffiliateReports.Use(handler.RBACMiddleware("affiliates:*"))
	adminAffiliateReports.GET("/summary", h.AdminAffiliateReportSummary)
	adminAffiliateReports.GET("/liability", h.AdminAffiliateReportLiability)
	adminAffiliateReports.GET("/orders", h.AdminListAffiliateReportOrders)
	adminAffiliateReports.GET("/orders/export", h.AdminAffiliateReportOrdersExport)

	adminPartnerReports := admin.Group("/partner-reports")
	adminPartnerReports.Use(handler.RBACMiddleware("affiliates:*"))
	adminPartnerReports.GET("/orders", h.AdminPartnerReport)
	adminPartnerReports.GET("/orders/export", h.AdminPartnerReportExport)

	adminAffiliateJobs := admin.Group("/affiliate-jobs")
	adminAffiliateJobs.Use(handler.RBACMiddleware("affiliates:*"))
	adminAffiliateJobs.POST("/run", h.AdminRunAffiliateJobs)
}

// RegisterRoutesForTest is the same as registerRoutes but exported for handler tests.
func RegisterRoutesForTest(e *echo.Echo, h *handler.Handler, svc *service.Service, jwtSigner *infra.JWTSigner) {
	registerRoutes(e, h, svc, jwtSigner)
}
