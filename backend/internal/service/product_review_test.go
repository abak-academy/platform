package service

import (
	"context"
	"errors"
	"testing"

	"github.com/google/uuid"

	"akademi-bimbel/internal/model"
	"akademi-bimbel/internal/repository"
)

func TestMaskReviewerName(t *testing.T) {
	cases := map[string]string{
		"Budi Santoso":        "Budi S.",
		"  budi   santoso  x": "budi S.",
		"Budi":                "Budi",
		"   ":                 "Pembeli",
		"":                    "Pembeli",
		"Siti éka":            "Siti É.",
	}
	for in, want := range cases {
		if got := maskReviewerName(in); got != want {
			t.Errorf("maskReviewerName(%q) = %q, want %q", in, got, want)
		}
	}
}

func seedReviewUser(t *testing.T, repo *repository.Repository, name string) string {
	t.Helper()
	var id string
	if err := repo.Pool().QueryRow(context.Background(),
		`INSERT INTO users (name, username, role, status, otp_enabled) VALUES ($1, $2, 'student', 'active', false) RETURNING id::text`,
		name, "rev_"+uniqueSuffix(),
	).Scan(&id); err != nil {
		t.Fatalf("seed user: %v", err)
	}
	return id
}

func seedReviewOrder(t *testing.T, repo *repository.Repository, userID, productID string, qty int, paid bool, refunded bool) {
	t.Helper()
	ctx := context.Background()
	status, reason := "payment_pending", (*string)(nil)
	if paid {
		status = "paid"
	}
	if refunded {
		status = "cancelled"
		r := "refunded"
		reason = &r
	}
	var orderID string
	if err := repo.Pool().QueryRow(ctx,
		`INSERT INTO orders (student_id, status, subtotal, total, paid_at, cancellation_reason, cancelled_at)
		 VALUES ($1, $2, 1000, 1000, CASE WHEN $3 THEN now() END, $4, CASE WHEN $4::text IS NOT NULL THEN now() END) RETURNING id::text`,
		userID, status, paid, reason,
	).Scan(&orderID); err != nil {
		t.Fatalf("seed order: %v", err)
	}
	if _, err := repo.Pool().Exec(ctx,
		`INSERT INTO order_item (order_id, product_id, product_type, name, unit_price, qty, jumlah, weight_grams)
		 VALUES ($1, $2, 'book', 'x', 1000, $3, $4, 0)`, orderID, productID, qty, 1000*qty,
	); err != nil {
		t.Fatalf("seed order item: %v", err)
	}
}

func TestProductReview_CanReviewOnlyAfterPaidNonRefundedOrder(t *testing.T) {
	svc, repo := newRealDBService(t)
	ctx := context.Background()
	p := seedGroupingProduct(t, repo, "Review Book "+uniqueSuffix())
	pending, paid, refunded, none := seedReviewUser(t, repo, "A"), seedReviewUser(t, repo, "B"), seedReviewUser(t, repo, "C"), seedReviewUser(t, repo, "D")
	seedReviewOrder(t, repo, pending, p.ID, 1, false, false)
	seedReviewOrder(t, repo, paid, p.ID, 1, true, false)
	seedReviewOrder(t, repo, refunded, p.ID, 1, true, true)

	for user, want := range map[string]bool{pending: false, paid: true, refunded: false, none: false} {
		my, err := svc.GetMyProductReview(ctx, user, p.ID)
		if err != nil {
			t.Fatalf("GetMyProductReview: %v", err)
		}
		if my.CanReview != want || my.Review != nil {
			t.Errorf("user %s: can_review=%v review=%v, want can_review=%v review=nil", user, my.CanReview, my.Review, want)
		}
	}
	if _, err := svc.UpsertMyProductReview(ctx, none, p.ID, 5, "x"); !errors.Is(err, ErrReviewNotPurchased) {
		t.Fatalf("non-buyer upsert err = %v, want ErrReviewNotPurchased", err)
	}
}

func TestProductReview_UpsertValidationAndHiddenStatusKept(t *testing.T) {
	svc, repo := newRealDBService(t)
	ctx := context.Background()
	p := seedGroupingProduct(t, repo, "Review Book "+uniqueSuffix())
	u := seedReviewUser(t, repo, "Budi Santoso")
	seedReviewOrder(t, repo, u, p.ID, 1, true, false)

	for _, rating := range []int{0, 6, -1} {
		if _, err := svc.UpsertMyProductReview(ctx, u, p.ID, rating, ""); !errors.Is(err, ErrValidation) {
			t.Errorf("rating %d err = %v, want ErrValidation", rating, err)
		}
	}
	long := make([]rune, 1001)
	for i := range long {
		long[i] = 'a'
	}
	if _, err := svc.UpsertMyProductReview(ctx, u, p.ID, 5, string(long)); !errors.Is(err, ErrValidation) {
		t.Errorf("long comment err = %v, want ErrValidation", err)
	}

	first, err := svc.UpsertMyProductReview(ctx, u, p.ID, 4, "  bagus  ")
	if err != nil {
		t.Fatalf("first upsert: %v", err)
	}
	if first.Comment != "bagus" || first.Status != "published" {
		t.Fatalf("first = %+v, want trimmed comment and published", first)
	}
	if _, err := svc.AdminSetProductReviewStatus(ctx, first.ID, "hidden"); err != nil {
		t.Fatalf("hide: %v", err)
	}
	second, err := svc.UpsertMyProductReview(ctx, u, p.ID, 2, "")
	if err != nil {
		t.Fatalf("second upsert: %v", err)
	}
	if second.ID != first.ID || second.Rating != 2 || second.Status != "hidden" {
		t.Fatalf("second = %+v, want same id, rating 2, still hidden", second)
	}
	var n int
	if err := repo.Pool().QueryRow(ctx, `SELECT COUNT(*) FROM product_review WHERE product_id = $1`, p.ID).Scan(&n); err != nil || n != 1 {
		t.Fatalf("rows = %d err = %v, want 1", n, err)
	}
}

func TestProductReview_PublicSummaryCountsOnlyPublishedAndMasksName(t *testing.T) {
	svc, repo := newRealDBService(t)
	ctx := context.Background()
	p := seedGroupingProduct(t, repo, "Review Book "+uniqueSuffix())
	var hiddenID string
	for i, rating := range []int{5, 5, 3, 1} {
		u := seedReviewUser(t, repo, "Budi Santoso")
		seedReviewOrder(t, repo, u, p.ID, 2, true, false)
		r, err := svc.UpsertMyProductReview(ctx, u, p.ID, rating, "ok")
		if err != nil {
			t.Fatalf("upsert: %v", err)
		}
		if i == 3 {
			hiddenID = r.ID
		}
	}
	if _, err := svc.AdminSetProductReviewStatus(ctx, hiddenID, "hidden"); err != nil {
		t.Fatalf("hide: %v", err)
	}

	got, err := svc.ListProductReviews(ctx, p.ID, 20, 0)
	if err != nil {
		t.Fatalf("ListProductReviews: %v", err)
	}
	if got.Total != 3 || got.Summary.Count != 3 || got.Summary.Avg != 4.3 || got.Summary.Distribution != [5]int{0, 0, 1, 0, 2} {
		t.Fatalf("summary = %+v total=%d", got.Summary, got.Total)
	}
	if len(got.Reviews) != 3 || got.Reviews[0].Reviewer != "Budi S." {
		t.Fatalf("reviews = %+v", got.Reviews)
	}
	page, err := svc.ListProductReviews(ctx, p.ID, 1, 2)
	if err != nil || len(page.Reviews) != 1 || page.Total != 3 {
		t.Fatalf("page = %+v err = %v", page, err)
	}
}

func TestProductReview_UnknownOrDraftProductIsNotFound(t *testing.T) {
	svc, repo := newRealDBService(t)
	ctx := context.Background()
	if _, err := svc.ListProductReviews(ctx, uuid.NewString(), 20, 0); !errors.Is(err, ErrProductNotFound) {
		t.Fatalf("unknown product err = %v", err)
	}
	draft := model.Product{Type: "book", Name: "Draft " + uniqueSuffix(), Price: 1000, Status: "draft"}
	if err := repo.CreateProduct(ctx, &draft); err != nil {
		t.Fatalf("seed draft: %v", err)
	}
	if _, err := svc.ListProductReviews(ctx, draft.ID, 20, 0); !errors.Is(err, ErrProductNotFound) {
		t.Fatalf("draft product err = %v", err)
	}
}

func TestPublicProducts_CarrySoldCountAndRatings(t *testing.T) {
	svc, repo := newRealDBService(t)
	ctx := context.Background()
	p := seedGroupingProduct(t, repo, "Review Book "+uniqueSuffix())
	a, b := seedReviewUser(t, repo, "A One"), seedReviewUser(t, repo, "B Two")
	seedReviewOrder(t, repo, a, p.ID, 3, true, false)
	seedReviewOrder(t, repo, b, p.ID, 2, true, false)
	seedReviewOrder(t, repo, b, p.ID, 2, true, true)
	if _, err := svc.UpsertMyProductReview(ctx, a, p.ID, 5, ""); err != nil {
		t.Fatalf("upsert: %v", err)
	}

	admin, err := svc.GetProduct(ctx, p.ID, RoleSuperAdmin)
	if err != nil || admin.SoldCount != 0 || admin.RatingCount != 0 {
		t.Fatalf("admin read = %+v err = %v, want unenriched", admin, err)
	}
	detail, err := svc.GetProduct(ctx, p.ID, RoleStudent)
	if err != nil {
		t.Fatalf("GetProduct: %v", err)
	}
	if detail.SoldCount != 5 || detail.RatingAvg != 5 || detail.RatingCount != 1 {
		t.Fatalf("detail sold=%d avg=%v count=%d, want 5/5/1", detail.SoldCount, detail.RatingAvg, detail.RatingCount)
	}

	g, err := svc.AdminCreateProductGrouping(ctx, model.ProductGrouping{Name: "Review Shelf " + uniqueSuffix(), Kind: model.ProductGroupingKindEtalase})
	if err != nil {
		t.Fatalf("create etalase: %v", err)
	}
	if _, err := svc.AdminUpdateProductGrouping(ctx, g.ID, ProductGroupingPatch{Status: grpStr(model.ProductGroupingStatusPublished)}); err != nil {
		t.Fatalf("publish etalase: %v", err)
	}
	if _, _, err := svc.AdminSetGroupingProducts(ctx, g.ID, []string{p.ID}); err != nil {
		t.Fatalf("set members: %v", err)
	}
	list, _, err := svc.ListProducts(ctx, repository.ProductFilter{GroupingID: g.ID}, "")
	if err != nil || len(list) != 1 || list[0].ID != p.ID {
		t.Fatalf("list = %+v err = %v, want exactly the seeded product", list, err)
	}
	if list[0].SoldCount != 5 || list[0].RatingCount != 1 {
		t.Fatalf("list item sold=%d count=%d, want 5/1", list[0].SoldCount, list[0].RatingCount)
	}
}

func TestAdminProductReviews_FilterAndPatch(t *testing.T) {
	svc, repo := newRealDBService(t)
	ctx := context.Background()
	p := seedGroupingProduct(t, repo, "Review Book "+uniqueSuffix())
	u := seedReviewUser(t, repo, "Zed Zulu")
	seedReviewOrder(t, repo, u, p.ID, 1, true, false)
	r, err := svc.UpsertMyProductReview(ctx, u, p.ID, 4, "unik-"+uniqueSuffix())
	if err != nil {
		t.Fatalf("upsert: %v", err)
	}

	rows, total, err := svc.AdminListProductReviews(ctx, model.AdminReviewFilter{Status: "published", Q: r.Comment}, 0, 0)
	if err != nil || total != 1 || len(rows) != 1 || rows[0].ProductName != p.Name || rows[0].ReviewerName != "Zed Zulu" {
		t.Fatalf("list = %+v total=%d err=%v", rows, total, err)
	}
	if rows[0].ProductType != p.Type || rows[0].ProductPrice != p.Price || rows[0].ProductStock != p.Stock {
		t.Fatalf("product info = %q %d %d, want %q %d %d", rows[0].ProductType, rows[0].ProductPrice, rows[0].ProductStock, p.Type, p.Price, p.Stock)
	}
	for name, f := range map[string]model.AdminReviewFilter{
		"type match":    {Q: r.Comment, ProductType: p.Type},
		"product match": {Q: r.Comment, ProductID: p.ID},
	} {
		if _, n, err := svc.AdminListProductReviews(ctx, f, 0, 0); err != nil || n != 1 {
			t.Fatalf("%s: total=%d err=%v, want 1", name, n, err)
		}
	}
	if _, n, _ := svc.AdminListProductReviews(ctx, model.AdminReviewFilter{Q: r.Comment, ProductType: "course"}, 0, 0); p.Type != "course" && n != 0 {
		t.Fatalf("type course total = %d, want 0", n)
	}
	if _, _, err := svc.AdminListProductReviews(ctx, model.AdminReviewFilter{ProductType: "bogus"}, 0, 0); !errors.Is(err, ErrValidation) {
		t.Fatalf("bogus type err = %v, want ErrValidation", err)
	}
	row, err := svc.AdminSetProductReviewStatus(ctx, r.ID, "hidden")
	if err != nil || row.Status != "hidden" || row.ID != r.ID {
		t.Fatalf("patch = %+v err = %v", row, err)
	}
	if _, total, _ := svc.AdminListProductReviews(ctx, model.AdminReviewFilter{Status: "published", Q: r.Comment}, 0, 0); total != 0 {
		t.Fatalf("published total after hide = %d, want 0", total)
	}
	if _, err := svc.AdminSetProductReviewStatus(ctx, r.ID, "bogus"); !errors.Is(err, ErrValidation) {
		t.Fatalf("bogus status err = %v", err)
	}
	if _, err := svc.AdminSetProductReviewStatus(ctx, uuid.NewString(), "hidden"); !errors.Is(err, ErrReviewNotFound) {
		t.Fatalf("missing err = %v", err)
	}
}
