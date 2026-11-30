package handler

import (
	"net/http"
	"strconv"

	"akademi-bimbel/internal/infra"
	"akademi-bimbel/internal/model"
	"github.com/labstack/echo/v4"
)

func (h *Handler) ListProductReviews(c echo.Context) error {
	limit, _ := strconv.Atoi(c.QueryParam("limit"))
	offset, _ := strconv.Atoi(c.QueryParam("offset"))
	if limit == 0 {
		limit = 20
	}
	out, err := h.svc.ListProductReviews(c.Request().Context(), c.Param("id"), limit, offset)
	if err != nil {
		return mapServiceError(c, err)
	}
	return c.JSON(http.StatusOK, out)
}

func (h *Handler) GetMyProductReview(c echo.Context) error {
	claims, _ := c.Get("claims").(*infra.Claims)
	if claims == nil || claims.Sub == "" {
		return c.JSON(http.StatusUnauthorized, APIError{Code: "unauthorized", Message: "missing auth"})
	}
	out, err := h.svc.GetMyProductReview(c.Request().Context(), claims.Sub, c.Param("id"))
	if err != nil {
		return mapServiceError(c, err)
	}
	return c.JSON(http.StatusOK, out)
}

func (h *Handler) UpsertMyProductReview(c echo.Context) error {
	claims, _ := c.Get("claims").(*infra.Claims)
	if claims == nil || claims.Sub == "" {
		return c.JSON(http.StatusUnauthorized, APIError{Code: "unauthorized", Message: "missing auth"})
	}
	var req struct {
		Rating  int    `json:"rating"`
		Comment string `json:"comment"`
	}
	if err := c.Bind(&req); err != nil {
		return badRequest(c, "invalid request body")
	}
	out, err := h.svc.UpsertMyProductReview(c.Request().Context(), claims.Sub, c.Param("id"), req.Rating, req.Comment)
	if err != nil {
		return mapServiceError(c, err)
	}
	return c.JSON(http.StatusOK, out)
}

func (h *Handler) AdminListProductReviews(c echo.Context) error {
	limit, _ := strconv.Atoi(c.QueryParam("limit"))
	offset, _ := strconv.Atoi(c.QueryParam("offset"))
	rows, total, err := h.svc.AdminListProductReviews(c.Request().Context(), model.AdminReviewFilter{
		Status: c.QueryParam("status"), Q: c.QueryParam("q"), ProductType: c.QueryParam("product_type"), ProductID: c.QueryParam("product_id"),
	}, limit, offset)
	if err != nil {
		return mapServiceError(c, err)
	}
	return c.JSON(http.StatusOK, map[string]any{"data": rows, "total": total})
}

func (h *Handler) AdminSetProductReviewStatus(c echo.Context) error {
	var req struct {
		Status string `json:"status"`
	}
	if err := c.Bind(&req); err != nil {
		return badRequest(c, "invalid request body")
	}
	row, err := h.svc.AdminSetProductReviewStatus(c.Request().Context(), c.Param("id"), req.Status)
	if err != nil {
		return mapServiceError(c, err)
	}
	return c.JSON(http.StatusOK, row)
}
