package service

import (
	"akademi-bimbel/internal/repository"
	"bytes"
	"context"
	"encoding/csv"
	"fmt"
	"strings"

	"github.com/xuri/excelize/v2"
)

var schoolExportColumns = []string{"NPSN", "Nama Sekolah", "Jenjang", "Provinsi", "Kota/Kabupaten", "Alamat"}

func schoolExportRowFields(row repository.SchoolExportRow) []string {
	return csvSafeRow(
		strOrEmpty(row.NPSN),
		row.Name,
		strings.Join(row.SchoolTypes, "; "),
		strOrEmpty(row.ProvinsiName),
		strOrEmpty(row.KotaName),
		strOrEmpty(row.Alamat),
	)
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
// cursor/limit (export always returns the full filtered set), plus the
// requested output Format ("csv" or "xlsx").
type AdminExportSchoolsParams struct {
	Q          string
	Status     string
	ProvinsiID string
	KotaID     string
	SchoolType string
	Format     string
}

// AdminExportSchools returns the export file bytes for every school matching
// params' filters. Returns ErrExportTooLarge instead of running the full
// unbounded fetch when the filtered count exceeds schoolExportMaxRows.
func (s *Service) AdminExportSchools(ctx context.Context, params AdminExportSchoolsParams) ([]byte, error) {
	if params.Format != "csv" && params.Format != "xlsx" {
		return nil, fmt.Errorf("%w: %s", ErrInvalidExportFormat, params.Format)
	}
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

	if params.Format == "xlsx" {
		return BuildSchoolExportXLSX(rows)
	}
	return BuildSchoolExportCSV(rows)
}

// BuildSchoolExportCSV renders rows as CSV: NPSN, Nama Sekolah, Jenjang,
// Provinsi, Kota/Kabupaten, Alamat — the same column set and order as
// BuildSchoolExportXLSX.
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

// BuildSchoolExportXLSX renders rows as a single-sheet XLSX workbook with
// the same columns as BuildSchoolExportCSV.
func BuildSchoolExportXLSX(rows []repository.SchoolExportRow) ([]byte, error) {
	f := excelize.NewFile()
	defer func() { _ = f.Close() }()

	const sheet = "Sekolah"
	index, err := f.NewSheet(sheet)
	if err != nil {
		return nil, err
	}
	f.SetActiveSheet(index)
	f.DeleteSheet("Sheet1")

	if err := f.SetSheetRow(sheet, "A1", &schoolExportColumns); err != nil {
		return nil, err
	}
	for i, row := range rows {
		cell, err := excelize.CoordinatesToCellName(1, i+2)
		if err != nil {
			return nil, err
		}
		fields := schoolExportRowFields(row)
		values := make([]any, len(fields))
		for j, v := range fields {
			values[j] = v
		}
		if err := f.SetSheetRow(sheet, cell, &values); err != nil {
			return nil, err
		}
	}

	var buf bytes.Buffer
	if err := f.Write(&buf); err != nil {
		return nil, err
	}
	return buf.Bytes(), nil
}
