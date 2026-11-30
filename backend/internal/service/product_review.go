package service

import (
	"context"
	"errors"
	"fmt"
	"slices"
	"strings"
	"unicode/utf8"

	"github.com/google/uuid"

	"akademi-bimbel/internal/model"
	"akademi-bimbel/internal/repository"
)

const maxReviewComment = 1000

func maskReviewerName(name string) string {
	words := strings.Fields(name)
	switch len(words) {
	case 0:
		return "Pembeli"
	case 1:
		return words[0]
	}
	initial, _ := utf8.DecodeRuneInString(words[1])
	return words[0] + " " + strings.ToUpper(string(initial)) + "."
}

func (s *Service) enrichProducts(ctx context.Context, products []model.Product) error {
	if len(products) == 0 {
		return nil
	}
	ids := make([]string, len(products))
	for i, p := range products {
		ids[i] = p.ID
	}
	uuids, err := parseUUIDs(ids)
	if err != nil {
		return err
	}
	stats, err := s.storeRepo.ProductStats(ctx, uuids)
	if err != nil {
		return err
	}
	for i := range products {
		st := stats[products[i].ID]
		products[i].SoldCount, products[i].RatingAvg, products[i].RatingCount = st.SoldCount, st.RatingAvg, st.RatingCount
	}
	return nil
}

func (s *Service) ListProductReviews(ctx context.Context, productID string, limit, offset int) (model.PublicReviewList, error) {
	pid, err := parseUUID(productID)
	if err != nil {
		return model.PublicReviewList{}, ErrProductNotFound
	}
	if _, err := s.getProduct(ctx, productID, RoleStudent); err != nil {
		return model.PublicReviewList{}, err
	}
	limit = min(max(limit, 1), 50)
	offset = max(offset, 0)
	sum, err := s.storeRepo.PublishedReviewSummary(ctx, pid)
	if err != nil {
		return model.PublicReviewList{}, err
	}
	reviews, err := s.storeRepo.ListPublishedReviews(ctx, pid, limit, offset)
	if err != nil {
		return model.PublicReviewList{}, err
	}
	for i := range reviews {
		reviews[i].Reviewer = maskReviewerName(reviews[i].Reviewer)
	}
	return model.PublicReviewList{Summary: sum, Reviews: reviews, Total: sum.Count}, nil
}

func (s *Service) GetMyProductReview(ctx context.Context, userID, productID string) (model.MyReview, error) {
	pid, err := parseUUID(productID)
	if err != nil {
		return model.MyReview{}, ErrProductNotFound
	}
	uid, err := parseUUID(userID)
	if err != nil {
		return model.MyReview{}, ErrForbidden
	}
	if _, err := s.getProduct(ctx, productID, RoleStudent); err != nil {
		return model.MyReview{}, err
	}
	can, err := s.storeRepo.HasPurchasedProduct(ctx, uid, pid)
	if err != nil {
		return model.MyReview{}, err
	}
	review, err := s.storeRepo.GetMyReview(ctx, uid, pid)
	if err != nil {
		return model.MyReview{}, err
	}
	return model.MyReview{CanReview: can, Review: review}, nil
}

func (s *Service) UpsertMyProductReview(ctx context.Context, userID, productID string, rating int, comment string) (model.ProductReview, error) {
	comment = strings.TrimSpace(comment)
	if rating < 1 || rating > 5 {
		return model.ProductReview{}, fmt.Errorf("%w: rating must be between 1 and 5", ErrValidation)
	}
	if strings.ContainsRune(comment, 0) {
		return model.ProductReview{}, fmt.Errorf("%w: comment contains an invalid character", ErrValidation)
	}
	if utf8.RuneCountInString(comment) > maxReviewComment {
		return model.ProductReview{}, fmt.Errorf("%w: comment must be at most %d characters", ErrValidation, maxReviewComment)
	}
	my, err := s.GetMyProductReview(ctx, userID, productID)
	if err != nil {
		return model.ProductReview{}, err
	}
	if !my.CanReview {
		return model.ProductReview{}, ErrReviewNotPurchased
	}
	uid, _ := parseUUID(userID)
	pid, _ := parseUUID(productID)
	return s.storeRepo.UpsertReview(ctx, uid, pid, rating, comment)
}

var reviewProductTypes = []string{"book", "course", "exam", "merchandise", "medal"}

func (s *Service) AdminListProductReviews(ctx context.Context, f model.AdminReviewFilter, limit, offset int) ([]model.AdminReviewRow, int, error) {
	if f.Status != "" && f.Status != "published" && f.Status != "hidden" {
		return nil, 0, fmt.Errorf("%w: status must be published or hidden", ErrValidation)
	}
	if f.ProductType != "" && !slices.Contains(reviewProductTypes, f.ProductType) {
		return nil, 0, fmt.Errorf("%w: product_type must be one of %s", ErrValidation, strings.Join(reviewProductTypes, ", "))
	}
	if f.ProductID != "" {
		if _, err := uuid.Parse(f.ProductID); err != nil {
			return nil, 0, fmt.Errorf("%w: product_id must be a UUID", ErrValidation)
		}
	}
	f.Q = strings.TrimSpace(f.Q)
	if limit <= 0 {
		limit = 20
	}
	return s.storeRepo.AdminListReviews(ctx, f, min(limit, 100), max(offset, 0))
}

func (s *Service) AdminSetProductReviewStatus(ctx context.Context, id, status string) (model.AdminReviewRow, error) {
	if status != "published" && status != "hidden" {
		return model.AdminReviewRow{}, fmt.Errorf("%w: status must be published or hidden", ErrValidation)
	}
	rid, err := parseUUID(id)
	if err != nil {
		return model.AdminReviewRow{}, ErrReviewNotFound
	}
	row, err := s.storeRepo.AdminSetReviewStatus(ctx, rid, status)
	if errors.Is(err, repository.ErrNotFound) {
		return row, ErrReviewNotFound
	}
	return row, err
}
