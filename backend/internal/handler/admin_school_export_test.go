package handler_test

import (
	"context"
	"encoding/csv"
	"net/http"
	"strings"
	"testing"

	"akademi-bimbel/internal/service"

	"github.com/google/uuid"
)

func seedSchoolForExport(t *testing.T, env *testEnvWithStore, name, code, npsn string) uuid.UUID {
	t.Helper()
	var id uuid.UUID
	err := env.pool.QueryRow(context.Background(),
		`INSERT INTO school (name, code, npsn, school_types, status) VALUES ($1, $2, $3, '{"SMA"}', 'active') RETURNING id`,
		name, code, npsn,
	).Scan(&id)
	if err != nil {
		t.Fatalf("insert school: %v", err)
	}
	return id
}

func TestAdminExportSchools_NoToken_Returns401(t *testing.T) {
	env := newTestEnvWithStore(t)
	rec := getRequest(t, env.e, "/api/v1/admin/schools/export?format=csv", "")
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("want 401, got %d body=%s", rec.Code, rec.Body.String())
	}
}

// admin_school has no schools:read capability (see rbac.go) — it only sees
// its own school via other endpoints, not the cross-school export.
func TestAdminExportSchools_AdminSchoolRole_Returns403(t *testing.T) {
	env := newTestEnvWithStore(t)
	admin := seedUser(t, env.pool, service.RoleAdminSchool, "School Admin")
	token := mintTokenForEnv(t, env, admin.String(), service.RoleAdminSchool)

	rec := getRequest(t, env.e, "/api/v1/admin/schools/export?format=csv", token)
	if rec.Code != http.StatusForbidden {
		t.Fatalf("want 403, got %d body=%s", rec.Code, rec.Body.String())
	}
}

func TestAdminExportSchools_StudentRole_Returns403(t *testing.T) {
	env := newTestEnvWithStore(t)
	student := seedUser(t, env.pool, service.RoleStudent, "Some Student")
	token := mintTokenForEnv(t, env, student.String(), service.RoleStudent)

	rec := getRequest(t, env.e, "/api/v1/admin/schools/export?format=csv", token)
	if rec.Code != http.StatusForbidden {
		t.Fatalf("want 403, got %d body=%s", rec.Code, rec.Body.String())
	}
}

// admin_exam, admin_store, and super_admin all hold schools:read (see
// rbac.go) and must all reach a successful CSV export.
func TestAdminExportSchools_RolesWithSchoolsRead_Returns200CSV(t *testing.T) {
	for _, role := range []string{service.RoleAdminExam, service.RoleAdminStore, service.RoleSuperAdmin} {
		t.Run(role, func(t *testing.T) {
			env := newTestEnvWithStore(t)
			admin := seedUser(t, env.pool, role, "Export Admin")
			token := mintTokenForEnv(t, env, admin.String(), role)

			suffix := uuid.NewString()[:8]
			seedSchoolForExport(t, env, "Export CSV School "+suffix, "exphcsv_"+suffix, "")

			rec := getRequest(t, env.e, "/api/v1/admin/schools/export?format=csv&q="+suffix, token)
			if rec.Code != http.StatusOK {
				t.Fatalf("want 200, got %d body=%s", rec.Code, rec.Body.String())
			}
			if ct := rec.Header().Get("Content-Type"); !strings.HasPrefix(ct, "text/csv") {
				t.Errorf("Content-Type: want text/csv prefix, got %q", ct)
			}
			if cd := rec.Header().Get("Content-Disposition"); !strings.Contains(cd, ".csv") {
				t.Errorf("Content-Disposition: want a .csv filename, got %q", cd)
			}

			reader := csv.NewReader(strings.NewReader(rec.Body.String()))
			records, err := reader.ReadAll()
			if err != nil {
				t.Fatalf("parse csv body: %v", err)
			}
			if len(records) != 2 {
				t.Fatalf("want header + 1 data row, got %d records: %v", len(records), records)
			}
			if records[1][1] != "Export CSV School "+suffix {
				t.Errorf("want seeded school name in row, got %q", records[1][1])
			}
		})
	}
}

func TestAdminExportSchools_XLSXFormat_Returns200(t *testing.T) {
	env := newTestEnvWithStore(t)
	admin := seedUser(t, env.pool, service.RoleSuperAdmin, "Export Admin")
	token := mintTokenForEnv(t, env, admin.String(), service.RoleSuperAdmin)

	suffix := uuid.NewString()[:8]
	seedSchoolForExport(t, env, "Export XLSX School "+suffix, "exphxlsx_"+suffix, "")

	rec := getRequest(t, env.e, "/api/v1/admin/schools/export?format=xlsx&q="+suffix, token)
	if rec.Code != http.StatusOK {
		t.Fatalf("want 200, got %d body=%s", rec.Code, rec.Body.String())
	}
	if ct := rec.Header().Get("Content-Type"); ct != "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" {
		t.Errorf("Content-Type: got %q", ct)
	}
	if cd := rec.Header().Get("Content-Disposition"); !strings.Contains(cd, ".xlsx") {
		t.Errorf("Content-Disposition: want a .xlsx filename, got %q", cd)
	}
	if rec.Body.Len() == 0 {
		t.Error("want a non-empty xlsx body")
	}
}

func TestAdminExportSchools_FiltersNarrowResult(t *testing.T) {
	env := newTestEnvWithStore(t)
	admin := seedUser(t, env.pool, service.RoleSuperAdmin, "Export Admin")
	token := mintTokenForEnv(t, env, admin.String(), service.RoleSuperAdmin)

	suffix := uuid.NewString()[:8]
	q := "narrow_" + suffix
	seedSchoolForExport(t, env, "Narrow Match "+q, "nmatch_"+suffix, "")
	seedSchoolForExport(t, env, "Narrow Other "+q+"x", "nother_"+suffix, "")

	rec := getRequest(t, env.e, "/api/v1/admin/schools/export?format=csv&q=Narrow+Match+"+q, token)
	if rec.Code != http.StatusOK {
		t.Fatalf("want 200, got %d body=%s", rec.Code, rec.Body.String())
	}
	reader := csv.NewReader(strings.NewReader(rec.Body.String()))
	records, err := reader.ReadAll()
	if err != nil {
		t.Fatalf("parse csv body: %v", err)
	}
	if len(records) != 2 {
		t.Fatalf("want header + exactly 1 matching row, got %d records: %v", len(records), records)
	}
}

func TestAdminExportSchools_InvalidFormat_Returns400(t *testing.T) {
	env := newTestEnvWithStore(t)
	admin := seedUser(t, env.pool, service.RoleSuperAdmin, "Export Admin")
	token := mintTokenForEnv(t, env, admin.String(), service.RoleSuperAdmin)

	rec := getRequest(t, env.e, "/api/v1/admin/schools/export?format=pdf", token)
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("want 400, got %d body=%s", rec.Code, rec.Body.String())
	}
}
