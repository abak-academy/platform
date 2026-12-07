package repository

import (
	"context"
	"testing"

	"github.com/google/uuid"
	"github.com/stretchr/testify/require"
)

// seedProvinceCity inserts a fresh province+city pair with unique IDs, so
// this test does not depend on migration-seeded regions or on run order
// relative to other tests in this package that mutate the province/city
// tables (see region_test.go's own fixture comment).
func seedProvinceCity(t *testing.T, repo *Repository, name string) (provinceID, cityID string) {
	t.Helper()
	suffix := uuid.New().String()[:8]
	provinceID = "p_" + suffix
	cityID = "c_" + suffix
	ctx := context.Background()
	_, err := repo.pool.Exec(ctx, `INSERT INTO province (id, name) VALUES ($1, $2)`, provinceID, name+" Province")
	require.NoError(t, err)
	_, err = repo.pool.Exec(ctx, `INSERT INTO city (id, province_id, name) VALUES ($1, $2, $3)`, cityID, provinceID, name+" City")
	require.NoError(t, err)
	return provinceID, cityID
}

// seedSchoolRowFull inserts a school with npsn/school_types/provinsi/kota/
// alamat set, for export-row and filter assertions that need more than
// seedSchoolRow's name/code/status.
func seedSchoolRowFull(t *testing.T, repo *Repository, name, code, npsn string, schoolTypes []string, provinsiID, kotaID, alamat string) uuid.UUID {
	t.Helper()
	var id uuid.UUID
	err := repo.pool.QueryRow(context.Background(),
		`INSERT INTO school (name, code, npsn, school_types, provinsi_id, kota_id, alamat, status)
		 VALUES ($1, $2, $3, $4, $5, $6, $7, 'active') RETURNING id`,
		name, code, npsn, schoolTypes, provinsiID, kotaID, alamat,
	).Scan(&id)
	require.NoError(t, err)
	return id
}

func TestListSchoolsAdmin_provinsiKotaSchoolTypeFilters(t *testing.T) {
	pool := newGradingTestPool(t)
	repo := New(pool)
	ctx := context.Background()

	suffix := uuid.New().String()[:8]
	q := "regionfilt_" + suffix
	provinceA, cityA := seedProvinceCity(t, repo, "A_"+suffix)
	provinceB, cityB := seedProvinceCity(t, repo, "B_"+suffix)

	smaID := seedSchoolRowFull(t, repo, "SMA Match "+q, "sma_"+suffix, "", []string{"SMA"}, provinceA, cityA, "")
	smpID := seedSchoolRowFull(t, repo, "SMP Other Region "+q, "smp_"+suffix, "", []string{"SMP"}, provinceB, cityB, "")

	rows, _, err := repo.ListSchoolsAdmin(ctx, SchoolAdminFilter{Q: q, ProvinsiID: provinceA, Limit: 10})
	require.NoError(t, err)
	ids := idSet(rows)
	require.True(t, ids[smaID.String()], "school in matching provinsi should be included")
	require.False(t, ids[smpID.String()], "school in other provinsi should be excluded")

	rows, _, err = repo.ListSchoolsAdmin(ctx, SchoolAdminFilter{Q: q, KotaID: cityB, Limit: 10})
	require.NoError(t, err)
	ids = idSet(rows)
	require.True(t, ids[smpID.String()], "school in matching kota should be included")
	require.False(t, ids[smaID.String()], "school in other kota should be excluded")

	rows, _, err = repo.ListSchoolsAdmin(ctx, SchoolAdminFilter{Q: q, SchoolType: "SMA", Limit: 10})
	require.NoError(t, err)
	ids = idSet(rows)
	require.True(t, ids[smaID.String()], "SMA school should be included")
	require.False(t, ids[smpID.String()], "SMP school should be excluded from an SMA filter")
}

func idSet(rows []SchoolAdminRow) map[string]bool {
	out := map[string]bool{}
	for _, r := range rows {
		out[r.ID] = true
	}
	return out
}

func TestListSchoolsForExport_returnsEveryMatchingRowUnpaginated(t *testing.T) {
	pool := newGradingTestPool(t)
	repo := New(pool)
	ctx := context.Background()

	suffix := uuid.New().String()[:8]
	q := "exportall_" + suffix
	provinceID, cityID := seedProvinceCity(t, repo, "Export_"+suffix)

	const seeded = 25 // more than ListSchoolsAdmin's typical page size, to prove export does not paginate
	want := map[string]bool{}
	for i := 0; i < seeded; i++ {
		id := seedSchoolRowFull(t, repo, "Export School "+suffix+"_"+uuid.New().String()[:6], "exp_"+uuid.New().String()[:12], "", []string{"SMA"}, provinceID, cityID, "")
		want[id.String()] = true
	}

	rows, err := repo.ListSchoolsForExport(ctx, SchoolAdminFilter{ProvinsiID: provinceID})
	require.NoError(t, err)
	require.Len(t, rows, seeded, "every matching school must be returned in one call, with no implicit limit")

	_ = q
}

func TestListSchoolsForExport_includesProvinceAndCityNames(t *testing.T) {
	pool := newGradingTestPool(t)
	repo := New(pool)
	ctx := context.Background()

	suffix := uuid.New().String()[:8]
	provinceID, cityID := seedProvinceCity(t, repo, "Named_"+suffix)
	npsn := "npsn_" + suffix
	alamat := "Jl. Contoh No. 1"
	seedSchoolRowFull(t, repo, "Named Export School "+suffix, "named_"+suffix, npsn, []string{"SMA", "SMK"}, provinceID, cityID, alamat)

	rows, err := repo.ListSchoolsForExport(ctx, SchoolAdminFilter{ProvinsiID: provinceID})
	require.NoError(t, err)
	require.Len(t, rows, 1)

	row := rows[0]
	require.Equal(t, "Named Export School "+suffix, row.Name)
	require.Equal(t, "named_"+suffix, row.Code)
	require.NotNil(t, row.NPSN)
	require.Equal(t, npsn, *row.NPSN)
	require.ElementsMatch(t, []string{"SMA", "SMK"}, row.SchoolTypes)
	require.NotNil(t, row.ProvinsiName)
	require.Equal(t, "Named_"+suffix+" Province", *row.ProvinsiName)
	require.NotNil(t, row.KotaName)
	require.Equal(t, "Named_"+suffix+" City", *row.KotaName)
	require.NotNil(t, row.Alamat)
	require.Equal(t, alamat, *row.Alamat)
	require.Equal(t, "active", row.Status)
	require.Equal(t, 0, row.StudentCount, "no students registered to this fresh school")
	require.False(t, row.CreatedAt.IsZero())
}

func TestListSchoolsForExport_respectsStatusAndSchoolTypeFilters(t *testing.T) {
	pool := newGradingTestPool(t)
	repo := New(pool)
	ctx := context.Background()

	suffix := uuid.New().String()[:8]
	provinceID, cityID := seedProvinceCity(t, repo, "StatusType_"+suffix)

	activeSMA := seedSchoolRowFull(t, repo, "Active SMA "+suffix, "actsma_"+suffix, "", []string{"SMA"}, provinceID, cityID, "")
	seedSchoolRowFull(t, repo, "Active SMP "+suffix, "actsmp_"+suffix, "", []string{"SMP"}, provinceID, cityID, "")
	deactivated := seedSchoolRowFull(t, repo, "Deactivated SMA "+suffix, "deactsma_"+suffix, "", []string{"SMA"}, provinceID, cityID, "")
	_, err := repo.pool.Exec(ctx, `UPDATE school SET status = 'deactivated' WHERE id = $1`, deactivated)
	require.NoError(t, err)

	rows, err := repo.ListSchoolsForExport(ctx, SchoolAdminFilter{ProvinsiID: provinceID, Status: "active", SchoolType: "SMA"})
	require.NoError(t, err)
	require.Len(t, rows, 1)
	require.Equal(t, "Active SMA "+suffix, rows[0].Name)
	_ = activeSMA
}
