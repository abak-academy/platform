package repository

import (
	"context"
	"errors"
	"fmt"
	"math"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"akademi-bimbel/internal/model"
)

func (r *Repository) ProductStats(ctx context.Context, ids []uuid.UUID) (map[string]model.ProductStats, error) {
	rows, err := r.pool.Query(ctx, fmt.Sprintf(`WITH %s,
 sold AS (
   SELECT oi.product_id, SUM(oi.qty * e.sign) AS n
   FROM revenue_event e JOIN order_item oi ON oi.order_id = e.id
   WHERE oi.product_id = ANY($1) GROUP BY oi.product_id),
 rt AS (
   SELECT product_id, AVG(rating)::float8 AS avg, COUNT(*) AS n
   FROM product_review WHERE status = 'published' AND product_id = ANY($1) GROUP BY product_id)
 SELECT p::text, COALESCE(sold.n, 0), COALESCE(rt.avg, 0), COALESCE(rt.n, 0)
 FROM unnest($1::uuid[]) p
 LEFT JOIN sold ON sold.product_id = p
 LEFT JOIN rt ON rt.product_id = p`, revenueEventCTE), ids)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := make(map[string]model.ProductStats, len(ids))
	for rows.Next() {
		var id string
		var s model.ProductStats
		if err := rows.Scan(&id, &s.SoldCount, &s.RatingAvg, &s.RatingCount); err != nil {
			return nil, err
		}
		s.SoldCount = max(s.SoldCount, 0)
		s.RatingAvg = math.Round(s.RatingAvg*10) / 10
		out[id] = s
	}
	return out, rows.Err()
}

func (r *Repository) PublishedReviewSummary(ctx context.Context, productID uuid.UUID) (model.ReviewSummary, error) {
	var sum model.ReviewSummary
	rows, err := r.pool.Query(ctx, `SELECT rating, COUNT(*) FROM product_review WHERE product_id = $1 AND status = 'published' GROUP BY rating`, productID)
	if err != nil {
		return sum, err
	}
	defer rows.Close()
	total := 0
	for rows.Next() {
		var rating, n int
		if err := rows.Scan(&rating, &n); err != nil {
			return sum, err
		}
		sum.Distribution[rating-1] = n
		sum.Count += n
		total += rating * n
	}
	if sum.Count > 0 {
		sum.Avg = math.Round(float64(total)/float64(sum.Count)*10) / 10
	}
	return sum, rows.Err()
}

func (r *Repository) ListPublishedReviews(ctx context.Context, productID uuid.UUID, limit, offset int) ([]model.PublicReview, error) {
	rows, err := r.pool.Query(ctx, `SELECT v.id::text, v.rating, v.comment, u.name, v.created_at
 FROM product_review v JOIN users u ON u.id = v.user_id
 WHERE v.product_id = $1 AND v.status = 'published'
 ORDER BY v.created_at DESC, v.id LIMIT $2 OFFSET $3`, productID, limit, offset)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []model.PublicReview{}
	for rows.Next() {
		var v model.PublicReview
		if err := rows.Scan(&v.ID, &v.Rating, &v.Comment, &v.Reviewer, &v.CreatedAt); err != nil {
			return nil, err
		}
		out = append(out, v)
	}
	return out, rows.Err()
}

func (r *Repository) HasPurchasedProduct(ctx context.Context, userID, productID uuid.UUID) (bool, error) {
	var ok bool
	err := r.pool.QueryRow(ctx, `SELECT EXISTS (
 SELECT 1 FROM orders o JOIN order_item oi ON oi.order_id = o.id
 WHERE o.student_id = $1 AND oi.product_id = $2 AND o.paid_at IS NOT NULL
   AND NOT (o.status = 'cancelled' AND o.cancellation_reason = 'refunded'))`, userID, productID).Scan(&ok)
	return ok, err
}

func (r *Repository) GetMyReview(ctx context.Context, userID, productID uuid.UUID) (*model.ProductReview, error) {
	var v model.ProductReview
	err := r.pool.QueryRow(ctx, `SELECT id::text, rating, comment, status, created_at, updated_at FROM product_review WHERE product_id = $1 AND user_id = $2`,
		productID, userID).Scan(&v.ID, &v.Rating, &v.Comment, &v.Status, &v.CreatedAt, &v.UpdatedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &v, nil
}

func (r *Repository) UpsertReview(ctx context.Context, userID, productID uuid.UUID, rating int, comment string) (model.ProductReview, error) {
	var v model.ProductReview
	err := r.pool.QueryRow(ctx, `INSERT INTO product_review (product_id, user_id, rating, comment) VALUES ($1, $2, $3, $4)
 ON CONFLICT (product_id, user_id) DO UPDATE SET rating = EXCLUDED.rating, comment = EXCLUDED.comment, updated_at = now()
 RETURNING id::text, rating, comment, status, created_at, updated_at`, productID, userID, rating, comment,
	).Scan(&v.ID, &v.Rating, &v.Comment, &v.Status, &v.CreatedAt, &v.UpdatedAt)
	return v, err
}

const adminReviewCols = `v.id::text, v.product_id::text, p.name, p.type, COALESCE(p.image_url, ''), p.price::bigint, COALESCE(p.stock, 0), (p.stock IS NOT NULL), v.rating, v.comment, u.name, v.status, v.created_at`

const adminReviewFrom = ` FROM product_review v JOIN product p ON p.id = v.product_id JOIN users u ON u.id = v.user_id`

func scanAdminReview(row interface{ Scan(dest ...any) error }, v *model.AdminReviewRow) error {
	return row.Scan(&v.ID, &v.ProductID, &v.ProductName, &v.ProductType, &v.ProductImage, &v.ProductPrice, &v.ProductStock, &v.ProductStockLimited, &v.Rating, &v.Comment, &v.ReviewerName, &v.Status, &v.CreatedAt)
}

func (r *Repository) AdminListReviews(ctx context.Context, f model.AdminReviewFilter, limit, offset int) ([]model.AdminReviewRow, int, error) {
	const where = ` WHERE ($1 = '' OR v.status = $1)
   AND ($2 = '' OR v.comment ILIKE '%' || $2 || '%' OR p.name ILIKE '%' || $2 || '%' OR u.name ILIKE '%' || $2 || '%')
   AND ($3 = '' OR p.type = $3)
   AND ($4 = '' OR v.product_id::text = $4)`
	var total int
	if err := r.pool.QueryRow(ctx, `SELECT COUNT(*)`+adminReviewFrom+where, f.Status, f.Q, f.ProductType, f.ProductID).Scan(&total); err != nil {
		return nil, 0, err
	}
	rows, err := r.pool.Query(ctx, `SELECT `+adminReviewCols+adminReviewFrom+where+` ORDER BY v.created_at DESC, v.id LIMIT $5 OFFSET $6`, f.Status, f.Q, f.ProductType, f.ProductID, limit, offset)
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()
	out := []model.AdminReviewRow{}
	for rows.Next() {
		var v model.AdminReviewRow
		if err := scanAdminReview(rows, &v); err != nil {
			return nil, 0, err
		}
		out = append(out, v)
	}
	return out, total, rows.Err()
}

func (r *Repository) AdminSetReviewStatus(ctx context.Context, id uuid.UUID, status string) (model.AdminReviewRow, error) {
	var v model.AdminReviewRow
	err := scanAdminReview(r.pool.QueryRow(ctx, `WITH upd AS (UPDATE product_review SET status = $2, updated_at = now() WHERE id = $1 RETURNING *)
 SELECT `+adminReviewCols+` FROM upd v JOIN product p ON p.id = v.product_id JOIN users u ON u.id = v.user_id`, id, status), &v)
	if errors.Is(err, pgx.ErrNoRows) {
		return v, ErrNotFound
	}
	return v, err
}
