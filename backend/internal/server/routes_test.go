package server

import (
	"net/http"
	"net/http/httptest"
	"slices"
	"sort"
	"strings"
	"testing"

	"akademi-bimbel/internal/handler"
	"akademi-bimbel/internal/service"
	"github.com/labstack/echo/v4"
)

// TestRegisterRoutes_BulkExamOrderRoutesRegistered asserts that the 4
// bulk-exam-order routes are present in the production registerRoutes
// function. Blocker 1 from review_result.json: the routes exist on the
// Handler but were missing from the production routes.go — only registered
// in the test helper, masking the production gap.
func TestRegisterRoutes_BulkExamOrderRoutesRegistered(t *testing.T) {
	signer, svc, _ := newTestDeps(t)
	e := echo.New()
	e.HideBanner = true
	h := handler.New(svc)

	RegisterRoutesForTest(e, h, svc, signer)

	want := map[string]string{
		http.MethodGet:  "/api/v1/admin/bulk-exam-orders/exams",
		http.MethodPost: "/api/v1/admin/bulk-exam-orders",
	}
	optionalWant := []string{
		"/api/v1/admin/bulk-exam-orders/preview",
		"/api/v1/admin/bulk-exam-orders/:id/checkout",
	}

	registered := map[string]bool{}
	for _, r := range e.Routes() {
		registered[r.Method+"\x00"+r.Path] = true
	}

	for method, path := range want {
		key := method + "\x00" + path
		if !registered[key] {
			t.Errorf("route %s %s not registered", method, path)
		}
	}

	// For the parameterized routes, the path Echo stores is the pattern
	// (e.g. "/api/v1/admin/bulk-exam-orders/:id/checkout"). Collect all
	// registered paths under /admin/bulk-exam-orders and confirm the
	// expected set.
	gotPaths := map[string]bool{}
	for _, r := range e.Routes() {
		if r.Path == "/api/v1/admin/bulk-exam-orders/exams" ||
			r.Path == "/api/v1/admin/bulk-exam-orders/preview" ||
			r.Path == "/api/v1/admin/bulk-exam-orders/:id/checkout" {
			gotPaths[r.Path] = true
		}
	}

	missing := []string{}
	for _, p := range optionalWant {
		if !gotPaths[p] {
			missing = append(missing, p)
		}
	}
	if len(missing) > 0 {
		sort.Strings(missing)
		t.Errorf("expected bulk-exam-order route(s) not registered: %v", missing)
	}
}

// TestRegisterRoutes_ExamGrantBulkRoutesRegistered asserts that the two
// exam-grant bulk routes (presign + enqueue) are present in the production
// registerRoutes function, under the existing super-admin-only
// /admin/exam-grants group.
func TestRegisterRoutes_ExamGrantBulkRoutesRegistered(t *testing.T) {
	signer, svc, _ := newTestDeps(t)
	e := echo.New()
	e.HideBanner = true
	h := handler.New(svc)

	RegisterRoutesForTest(e, h, svc, signer)

	want := map[string]string{
		http.MethodPost: "/api/v1/admin/exam-grants/bulk/presign",
	}
	registered := map[string]bool{}
	for _, r := range e.Routes() {
		registered[r.Method+"\x00"+r.Path] = true
	}
	for method, path := range want {
		key := method + "\x00" + path
		if !registered[key] {
			t.Errorf("route %s %s not registered", method, path)
		}
	}

	gotPaths := map[string]bool{}
	for _, r := range e.Routes() {
		if r.Method == http.MethodPost && r.Path == "/api/v1/admin/exam-grants/bulk" {
			gotPaths[r.Path] = true
		}
	}
	if !gotPaths["/api/v1/admin/exam-grants/bulk"] {
		t.Errorf("route POST /api/v1/admin/exam-grants/bulk not registered")
	}
}

// TestRegisterRoutes_ExamRevokeRoutesRegistered asserts the three exam-revoke
// routes (manual + CSV presign + CSV enqueue) are present in the production
// registerRoutes function, under the super-admin-only /admin/exam-grants group.
func TestRegisterRoutes_ExamRevokeRoutesRegistered(t *testing.T) {
	signer, svc, _ := newTestDeps(t)
	e := echo.New()
	e.HideBanner = true
	h := handler.New(svc)

	RegisterRoutesForTest(e, h, svc, signer)

	want := []string{
		"/api/v1/admin/exam-grants/revoke",
		"/api/v1/admin/exam-grants/revoke/bulk/presign",
		"/api/v1/admin/exam-grants/revoke/bulk",
	}
	registered := map[string]bool{}
	for _, r := range e.Routes() {
		if r.Method == http.MethodPost {
			registered[r.Path] = true
		}
	}
	for _, path := range want {
		if !registered[path] {
			t.Errorf("route POST %s not registered", path)
		}
	}
}

func TestRegisterRoutes_ResultsWorkspaceRoutesRegistered(t *testing.T) {
	signer, svc, _ := newTestDeps(t)
	e := echo.New()
	e.HideBanner = true
	h := handler.New(svc)

	RegisterRoutesForTest(e, h, svc, signer)

	want := []string{
		"/api/v1/admin/exams/:id/results-workspace",
		"/api/v1/admin/exams/:id/results-workspace/:registration_id/attempts",
		"/api/v1/admin/exams/:id/results-workspace/sessions/:session_id",
	}
	registered := map[string]bool{}
	for _, r := range e.Routes() {
		if r.Method == http.MethodGet {
			registered[r.Path] = true
		}
	}
	for _, path := range want {
		if !registered[path] {
			t.Errorf("route GET %s not registered", path)
		}
	}
}

func TestRegisterRoutes_StudentPasswordGate(t *testing.T) {
	tests := []struct {
		role string
		want int
	}{
		{service.RoleStudent, http.StatusForbidden},
		{service.RoleAdminStore, http.StatusForbidden},
		{service.RoleAdminSchool, http.StatusForbidden},
		{service.RoleAdminExam, http.StatusBadRequest},
		{service.RoleSuperAdmin, http.StatusBadRequest},
	}

	for _, tt := range tests {
		t.Run(tt.role, func(t *testing.T) {
			signer, svc, mr := newTestDeps(t)
			e := echo.New()
			e.HideBanner = true
			RegisterRoutesForTest(e, handler.New(svc), svc, signer)

			token, jti, err := signer.SignAccess("user1", tt.role, nil, nil)
			if err != nil {
				t.Fatalf("sign: %v", err)
			}
			mr.Set("session:access:"+jti, "user1")

			req := httptest.NewRequest(http.MethodPatch, "/api/v1/admin/students/00000000-0000-0000-0000-000000000001/password", strings.NewReader("{}"))
			req.Header.Set(echo.HeaderContentType, echo.MIMEApplicationJSON)
			req.Header.Set("Authorization", "Bearer "+token)
			rec := httptest.NewRecorder()
			e.ServeHTTP(rec, req)

			if rec.Code != tt.want {
				t.Errorf("PATCH password as %s: got %d, want %d (body %s)", tt.role, rec.Code, tt.want, rec.Body.String())
			}
		})
	}
}

func TestRegisterRoutes_ResultsWorkspaceGate(t *testing.T) {
	tests := []struct {
		role string
		want int
	}{
		{service.RoleStudent, http.StatusForbidden},
		{service.RoleAdminStore, http.StatusForbidden},
		{service.RoleAdminSchool, http.StatusForbidden},
		{service.RoleAdminExam, http.StatusBadRequest},
		{service.RoleSuperAdmin, http.StatusBadRequest},
	}

	for _, tt := range tests {
		t.Run(tt.role, func(t *testing.T) {
			signer, svc, mr := newTestDeps(t)
			e := echo.New()
			e.HideBanner = true
			RegisterRoutesForTest(e, handler.New(svc), svc, signer)

			token, jti, err := signer.SignAccess("user1", tt.role, nil, nil)
			if err != nil {
				t.Fatalf("sign: %v", err)
			}
			mr.Set("session:access:"+jti, "user1")

			req := httptest.NewRequest(http.MethodGet, "/api/v1/admin/exams/not-a-uuid/results-workspace", nil)
			req.Header.Set("Authorization", "Bearer "+token)
			rec := httptest.NewRecorder()
			e.ServeHTTP(rec, req)

			if rec.Code != tt.want {
				t.Errorf("GET results-workspace as %s: got %d, want %d (body %s)", tt.role, rec.Code, tt.want, rec.Body.String())
			}
		})
	}
}

func TestRegisterRoutes_ExamPreviewGate(t *testing.T) {
	tests := []struct {
		role string
		want int
	}{
		{service.RoleStudent, http.StatusForbidden},
		{service.RoleAdminStore, http.StatusForbidden},
		{service.RoleAdminSchool, http.StatusForbidden},
		{service.RoleAdminExam, http.StatusBadRequest},
		{service.RoleSuperAdmin, http.StatusBadRequest},
	}

	for _, tt := range tests {
		t.Run(tt.role, func(t *testing.T) {
			signer, svc, mr := newTestDeps(t)
			e := echo.New()
			e.HideBanner = true
			RegisterRoutesForTest(e, handler.New(svc), svc, signer)

			token, jti, err := signer.SignAccess("user1", tt.role, nil, nil)
			if err != nil {
				t.Fatalf("sign: %v", err)
			}
			mr.Set("session:access:"+jti, "user1")

			req := httptest.NewRequest(http.MethodGet, "/api/v1/admin/exams/not-a-uuid/preview", nil)
			req.Header.Set("Authorization", "Bearer "+token)
			rec := httptest.NewRecorder()
			e.ServeHTTP(rec, req)

			if rec.Code != tt.want {
				t.Errorf("GET exam preview as %s: got %d, want %d (body %s)", tt.role, rec.Code, tt.want, rec.Body.String())
			}
		})
	}
}

func TestRegisterRoutes_ExamModuleGates(t *testing.T) {
	const grants = "/api/v1/admin/exam-grants"
	tests := []struct {
		name    string
		method  string
		path    string
		body    string
		allowed []string
	}{
		{"grant", http.MethodPost, grants, "{}", []string{service.RoleAdminExam, service.RoleSuperAdmin}},
		{"revoke", http.MethodPost, grants + "/revoke", "{}", []string{service.RoleAdminExam, service.RoleSuperAdmin}},
		{"search students", http.MethodGet, grants + "/students/search?school_id=bad", "", []string{service.RoleAdminExam, service.RoleSuperAdmin}},
		{"bulk grant presign", http.MethodPost, grants + "/bulk/presign", "", []string{service.RoleSuperAdmin}},
		{"bulk grant", http.MethodPost, grants + "/bulk", "{}", []string{service.RoleSuperAdmin}},
		{"bulk revoke presign", http.MethodPost, grants + "/revoke/bulk/presign", "", []string{service.RoleSuperAdmin}},
		{"bulk revoke", http.MethodPost, grants + "/revoke/bulk", "{}", []string{service.RoleSuperAdmin}},
		{"list schools", http.MethodGet, "/api/v1/admin/schools?status=bad", "", []string{service.RoleAdminExam, service.RoleAdminStore, service.RoleSuperAdmin}},
		// admin_exam/admin_store hold schools:create (Feature: school self-service) —
		// they may register schools, but not edit/deactivate them (no schools:write).
		{"create school", http.MethodPost, "/api/v1/admin/schools", "{bad", []string{service.RoleSuperAdmin, service.RoleAdminExam, service.RoleAdminStore}},
		{"import schools", http.MethodPost, "/api/v1/admin/schools/bulk", "{bad", []string{service.RoleSuperAdmin, service.RoleAdminExam, service.RoleAdminStore}},
		{"product relations", http.MethodPut, "/api/v1/admin/products/00000000-0000-0000-0000-000000000001/relations", "{bad", []string{service.RoleAdminExam, service.RoleSuperAdmin}},
	}
	roles := []string{service.RoleStudent, service.RoleAdminStore, service.RoleAdminSchool, service.RoleAdminExam, service.RoleSuperAdmin}

	for _, tt := range tests {
		for _, role := range roles {
			want := http.StatusForbidden
			if slices.Contains(tt.allowed, role) {
				want = http.StatusBadRequest
			}
			t.Run(tt.name+"/"+role, func(t *testing.T) {
				signer, svc, mr := newTestDeps(t)
				e := echo.New()
				e.HideBanner = true
				RegisterRoutesForTest(e, handler.New(svc), svc, signer)

				token, jti, err := signer.SignAccess("user1", role, nil, nil)
				if err != nil {
					t.Fatalf("sign: %v", err)
				}
				mr.Set("session:access:"+jti, "user1")

				req := httptest.NewRequest(tt.method, tt.path, strings.NewReader(tt.body))
				req.Header.Set(echo.HeaderContentType, echo.MIMEApplicationJSON)
				req.Header.Set("Authorization", "Bearer "+token)
				rec := httptest.NewRecorder()
				e.ServeHTTP(rec, req)

				if rec.Code != want {
					t.Errorf("%s %s as %s: got %d, want %d (body %s)", tt.method, tt.path, role, rec.Code, want, rec.Body.String())
				}
			})
		}
	}
}

func TestRegisterRoutes_CompetitionResultGate(t *testing.T) {
	paths := []struct{ method, path string }{
		{http.MethodGet, "/api/v1/admin/exams/not-a-uuid/competition-result"},
		{http.MethodPost, "/api/v1/admin/exams/not-a-uuid/competition-result/presign"},
		{http.MethodPost, "/api/v1/admin/exams/not-a-uuid/competition-result/preview"},
		{http.MethodPost, "/api/v1/admin/exams/not-a-uuid/competition-result/apply"},
		{http.MethodPost, "/api/v1/admin/exams/not-a-uuid/competition-result/publish"},
		{http.MethodPost, "/api/v1/admin/exams/not-a-uuid/competition-result/unpublish"},
		{http.MethodGet, "/api/v1/admin/exams/not-a-uuid/competition-result/results"},
		{http.MethodDelete, "/api/v1/admin/exams/not-a-uuid/competition-result"},
	}
	allowed := []string{service.RoleAdminExam, service.RoleSuperAdmin}
	roles := []string{service.RoleStudent, service.RoleAdminSchool, service.RoleAdminStore, service.RoleAdminExam, service.RoleSuperAdmin}

	for _, p := range paths {
		for _, role := range roles {
			want := http.StatusForbidden
			if slices.Contains(allowed, role) {
				want = http.StatusBadRequest
			}
			t.Run(p.method+" "+p.path+"/"+role, func(t *testing.T) {
				signer, svc, mr := newTestDeps(t)
				e := echo.New()
				e.HideBanner = true
				RegisterRoutesForTest(e, handler.New(svc), svc, signer)

				token, jti, err := signer.SignAccess("user1", role, nil, nil)
				if err != nil {
					t.Fatalf("sign: %v", err)
				}
				mr.Set("session:access:"+jti, "user1")

				req := httptest.NewRequest(p.method, p.path, strings.NewReader("{}"))
				req.Header.Set("Authorization", "Bearer "+token)
				req.Header.Set("Content-Type", "application/json")
				rec := httptest.NewRecorder()
				e.ServeHTTP(rec, req)

				if rec.Code != want {
					t.Errorf("%s %s as %s: got %d, want %d (body %s)", p.method, p.path, role, rec.Code, want, rec.Body.String())
				}
			})
		}
	}
}

func TestRegisterRoutes_EventSeriesIsPublic(t *testing.T) {
	signer, svc, _ := newTestDeps(t)
	e := echo.New()
	e.HideBanner = true
	RegisterRoutesForTest(e, handler.New(svc), svc, signer)

	registered := map[string]bool{}
	for _, r := range e.Routes() {
		registered[r.Method+" "+r.Path] = true
	}
	for _, want := range []string{"GET /api/v1/event-series", "GET /api/v1/event-series/:slug", "GET /api/v1/testimonials"} {
		if !registered[want] {
			t.Errorf("route %s not registered", want)
		}
	}
}
