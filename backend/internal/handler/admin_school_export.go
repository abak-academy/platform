package handler

import (
	"fmt"
	"net/http"
	"time"

	"akademi-bimbel/internal/service"

	"github.com/labstack/echo/v4"
)

// schoolExportTimestamp matches the WIB wall-clock convention
// examExportTimestamp already uses elsewhere in this package.
func schoolExportTimestamp() string {
	loc, err := time.LoadLocation("Asia/Jakarta")
	if err != nil {
		loc = time.UTC
	}
	return time.Now().In(loc).Format("20060102-150405")
}

// AdminExportSchools returns the current schools:read-filtered school set as
// a CSV download.
func (h *Handler) AdminExportSchools(c echo.Context) error {
	data, err := h.svc.AdminExportSchools(c.Request().Context(), service.AdminExportSchoolsParams{
		Q:          c.QueryParam("q"),
		Status:     c.QueryParam("status"),
		ProvinsiID: c.QueryParam("provinsi_id"),
		KotaID:     c.QueryParam("kota_id"),
		SchoolType: c.QueryParam("school_type"),
	})
	if err != nil {
		return mapServiceError(c, err)
	}

	filename := fmt.Sprintf("school-%s.csv", schoolExportTimestamp())
	c.Response().Header().Set("Content-Disposition", fmt.Sprintf(`attachment; filename="%s"`, filename))
	return c.Blob(http.StatusOK, "text/csv; charset=utf-8", data)
}
