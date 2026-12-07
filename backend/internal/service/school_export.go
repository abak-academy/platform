package service

import (
	"akademi-bimbel/internal/repository"
	"bytes"
	"context"
	"encoding/csv"
	"fmt"
	"strconv"
	"strings"
	"time"
)

var schoolExportColumns = []string{"NPSN", "Kode Sekolah", "Nama Sekolah", "Jenjang", "Provinsi", "Kota/Kabupaten", "Alamat", "Status", "Jumlah Siswa Terdaftar", "Tanggal Dibuat"}

func schoolExportRowFields(row repository.SchoolExportRow) []string {
	return csvSafeRow(
		strOrEmpty(row.NPSN),
		row.Code,
		row.Name,
		strings.Join(row.SchoolTypes, "; "),
		strOrEmpty(row.ProvinsiName),
		strOrEmpty(row.KotaName),
		strOrEmpty(row.Alamat),
		row.Status,
		strconv.Itoa(row.StudentCount),
		schoolExportDate(row.CreatedAt),
	)
}

// schoolExportDate matches schoolExportTimestamp's WIB convention (handler
// package) so the export's date column agrees with the file's timestamp.
func schoolExportDate(t time.Time) string {
	loc, err := time.LoadLocation("Asia/Jakarta")
	if err != nil {
		loc = time.UTC
	}
	return t.In(loc).Format("2006-01-02")
}

func strOrEmpty(v *string) string {
	if v == nil {
		return ""
	}
	return *v
}

// schoolExportMaxRows bounds AdminExportSchools: this is an admin-triggered,
// infrequent export, not a paginated API, so an unbounded result set is a
// memory/response-size risk rather than a normal case. 20,000 schools is far
// beyond any realistic filtered set today; hitting the cap means the admin
// should narrow the filters, not that the feature needs pagination. A var,
// not a const, so tests can exercise the over-cap path without seeding
// 20,000 real rows.
var schoolExportMaxRows = 20000

// AdminExportSchoolsParams mirrors AdminListSchoolsParams' filters, without
// cursor/limit (export always returns the full filtered set).
type AdminExportSchoolsParams struct {
	Q          string
	Status     string
	ProvinsiID string
	KotaID     string
	SchoolType string
}

// AdminExportSchools returns the CSV export bytes for every school matching
// params' filters. Returns ErrExportTooLarge instead of running the full
// unbounded fetch when the filtered count exceeds schoolExportMaxRows.
func (s *Service) AdminExportSchools(ctx context.Context, params AdminExportSchoolsParams) ([]byte, error) {
	if params.Status != "" && params.Status != "active" && params.Status != "deactivated" {
		return nil, fmt.Errorf("%w: %s", ErrInvalidStatusFilter, params.Status)
	}

	filter := repository.SchoolAdminFilter{
		Q:          params.Q,
		Status:     params.Status,
		ProvinsiID: params.ProvinsiID,
		KotaID:     params.KotaID,
		SchoolType: params.SchoolType,
	}

	counts, err := s.storeRepo.CountSchoolsAdmin(ctx, filter)
	if err != nil {
		return nil, err
	}
	if counts.Total > schoolExportMaxRows {
		return nil, fmt.Errorf("%w: %d matches", ErrExportTooLarge, counts.Total)
	}

	rows, err := s.storeRepo.ListSchoolsForExport(ctx, filter)
	if err != nil {
		return nil, err
	}

	return BuildSchoolExportCSV(rows)
}

// BuildSchoolExportCSV renders rows as CSV: NPSN, Kode Sekolah, Nama Sekolah,
// Jenjang, Provinsi, Kota/Kabupaten, Alamat, Status, Jumlah Siswa Terdaftar,
// Tanggal Dibuat.
func BuildSchoolExportCSV(rows []repository.SchoolExportRow) ([]byte, error) {
	var buf bytes.Buffer
	w := csv.NewWriter(&buf)
	if err := w.Write(schoolExportColumns); err != nil {
		return nil, err
	}
	for _, row := range rows {
		if err := w.Write(schoolExportRowFields(row)); err != nil {
			return nil, err
		}
	}
	w.Flush()
	if err := w.Error(); err != nil {
		return nil, err
	}
	return buf.Bytes(), nil
}
