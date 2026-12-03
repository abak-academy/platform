package service

import (
	"bytes"
	"context"
	"errors"
	"slices"
	"testing"

	"akademi-bimbel/internal/repository"

	"github.com/xuri/excelize/v2"
)

func ptr(s string) *string { return &s }

func TestBuildSchoolExportCSV_headerAndRows(t *testing.T) {
	rows := []repository.SchoolExportRow{
		{
			NPSN:         ptr("12345678"),
			Name:         "SMA Negeri 1",
			SchoolTypes:  []string{"SMA", "SMK"},
			ProvinsiName: ptr("DKI Jakarta"),
			KotaName:     ptr("Jakarta Selatan"),
			Alamat:       ptr("Jl. Contoh No. 1"),
		},
		{
			Name:        "=cmd|'/c calc'!A1", // formula-injection attempt via name
			SchoolTypes: nil,
			// NPSN/ProvinsiName/KotaName/Alamat all nil, to prove nil-safety.
		},
	}

	data, err := BuildSchoolExportCSV(rows)
	if err != nil {
		t.Fatalf("BuildSchoolExportCSV: %v", err)
	}
	lines := splitLines(string(data))

	if !slices.Contains(lines, "NPSN,Nama Sekolah,Jenjang,Provinsi,Kota/Kabupaten,Alamat") {
		t.Fatalf("missing expected header, got:\n%q", lines)
	}
	if !slices.Contains(lines, "12345678,SMA Negeri 1,SMA; SMK,DKI Jakarta,Jakarta Selatan,Jl. Contoh No. 1") {
		t.Fatalf("missing expected data row, got:\n%q", lines)
	}
	// csvSafeField must have neutralised the leading '=' so Excel/Sheets
	// treat it as literal text, not a formula.
	if !slices.Contains(lines, ",'=cmd|'/c calc'!A1,,,,") {
		t.Fatalf("formula-leading name not neutralised, got:\n%q", lines)
	}
}

func splitLines(s string) []string {
	var out []string
	start := 0
	for i := 0; i < len(s); i++ {
		if s[i] == '\n' {
			out = append(out, trimCR(s[start:i]))
			start = i + 1
		}
	}
	if start < len(s) {
		out = append(out, trimCR(s[start:]))
	}
	return out
}

func trimCR(s string) string {
	if len(s) > 0 && s[len(s)-1] == '\r' {
		return s[:len(s)-1]
	}
	return s
}

func TestBuildSchoolExportXLSX_headerAndRows(t *testing.T) {
	rows := []repository.SchoolExportRow{
		{
			NPSN:         ptr("87654321"),
			Name:         "SMK Negeri 2",
			SchoolTypes:  []string{"SMK"},
			ProvinsiName: ptr("Jawa Barat"),
			KotaName:     ptr("Bandung"),
			Alamat:       ptr("Jl. Lain No. 2"),
		},
	}

	data, err := BuildSchoolExportXLSX(rows)
	if err != nil {
		t.Fatalf("BuildSchoolExportXLSX: %v", err)
	}

	f, err := excelize.OpenReader(bytes.NewReader(data))
	if err != nil {
		t.Fatalf("OpenReader: %v", err)
	}
	defer f.Close()

	sheetRows, err := f.GetRows("Sekolah")
	if err != nil {
		t.Fatalf("GetRows: %v", err)
	}
	if len(sheetRows) != 2 {
		t.Fatalf("want 1 header + 1 data row, got %d rows", len(sheetRows))
	}
	wantHeader := []string{"NPSN", "Nama Sekolah", "Jenjang", "Provinsi", "Kota/Kabupaten", "Alamat"}
	for i, cell := range wantHeader {
		if sheetRows[0][i] != cell {
			t.Errorf("header[%d]: want %q, got %q", i, cell, sheetRows[0][i])
		}
	}
	wantRow := []string{"87654321", "SMK Negeri 2", "SMK", "Jawa Barat", "Bandung", "Jl. Lain No. 2"}
	for i, cell := range wantRow {
		if sheetRows[1][i] != cell {
			t.Errorf("row[%d]: want %q, got %q", i, cell, sheetRows[1][i])
		}
	}
}

func TestAdminExportSchools_emptyResultStillHasHeader_Integration(t *testing.T) {
	svc, _ := newRealDBService(t)
	ctx := context.Background()

	suffix := uniqueSuffix()
	data, err := svc.AdminExportSchools(ctx, AdminExportSchoolsParams{Q: "no-such-school-" + suffix, Format: "csv"})
	if err != nil {
		t.Fatalf("AdminExportSchools: %v", err)
	}
	if len(splitLines(string(data))) == 0 {
		t.Fatalf("want at least a header row for an empty result set")
	}
}

func TestAdminExportSchools_returnsAllMatchingRows_Integration(t *testing.T) {
	svc, _ := newRealDBService(t)
	ctx := context.Background()

	suffix := uniqueSuffix()
	q := "Export Svc School " + suffix
	for i := 0; i < 3; i++ {
		if _, err := svc.CreateSchool(ctx, q+"_"+string(rune('a'+i)), "svcexp_"+suffix+string(rune('a'+i)), nil, nil, nil, nil, nil); err != nil {
			t.Fatalf("CreateSchool: %v", err)
		}
	}

	data, err := svc.AdminExportSchools(ctx, AdminExportSchoolsParams{Q: q, Format: "csv"})
	if err != nil {
		t.Fatalf("AdminExportSchools: %v", err)
	}
	lines := splitLines(string(data))
	dataLines := 0
	for _, l := range lines[1:] {
		if l != "" {
			dataLines++
		}
	}
	if dataLines != 3 {
		t.Fatalf("want 3 data rows, got %d (lines=%v)", dataLines, lines)
	}
}

func TestAdminExportSchools_invalidFormat_Integration(t *testing.T) {
	svc, _ := newRealDBService(t)
	ctx := context.Background()

	_, err := svc.AdminExportSchools(ctx, AdminExportSchoolsParams{Format: "pdf"})
	if !errors.Is(err, ErrInvalidExportFormat) {
		t.Errorf("want ErrInvalidExportFormat, got %v", err)
	}
}

func TestAdminExportSchools_overCapReturnsErrExportTooLarge_Integration(t *testing.T) {
	svc, _ := newRealDBService(t)
	ctx := context.Background()

	suffix := uniqueSuffix()
	q := "capfilt_" + suffix
	for i := 0; i < 3; i++ {
		if _, err := svc.CreateSchool(ctx, q+"_"+string(rune('a'+i)), "cap_"+suffix+string(rune('a'+i)), nil, nil, nil, nil, nil); err != nil {
			t.Fatalf("CreateSchool: %v", err)
		}
	}

	original := schoolExportMaxRows
	schoolExportMaxRows = 2 // lower than the 3 seeded rows, to exercise the cap without seeding 20,000 real rows
	t.Cleanup(func() { schoolExportMaxRows = original })

	_, err := svc.AdminExportSchools(ctx, AdminExportSchoolsParams{Q: q, Format: "csv"})
	if !errors.Is(err, ErrExportTooLarge) {
		t.Errorf("want ErrExportTooLarge, got %v", err)
	}
}
