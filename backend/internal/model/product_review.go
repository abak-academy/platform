package model

import "time"

type ProductReview struct {
	ID        string    `json:"id"`
	Rating    int       `json:"rating"`
	Comment   string    `json:"comment"`
	Status    string    `json:"status"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

type PublicReview struct {
	ID        string    `json:"id"`
	Rating    int       `json:"rating"`
	Comment   string    `json:"comment"`
	Reviewer  string    `json:"reviewer"`
	CreatedAt time.Time `json:"created_at"`
}

type ReviewSummary struct {
	Avg          float64 `json:"avg"`
	Count        int     `json:"count"`
	Distribution [5]int  `json:"distribution"`
}

type PublicReviewList struct {
	Summary ReviewSummary  `json:"summary"`
	Reviews []PublicReview `json:"reviews"`
	Total   int            `json:"total"`
}

type MyReview struct {
	CanReview bool           `json:"can_review"`
	Review    *ProductReview `json:"review"`
}

type AdminReviewRow struct {
	ID           string `json:"id"`
	ProductID    string `json:"product_id"`
	ProductName  string `json:"product_name"`
	ProductType  string `json:"product_type"`
	ProductImage string `json:"product_image_url"`
	ProductPrice int64  `json:"product_price"`
	// ProductStock is meaningful only when ProductStockLimited.
	ProductStock        int       `json:"product_stock"`
	ProductStockLimited bool      `json:"product_stock_limited"`
	Rating              int       `json:"rating"`
	Comment             string    `json:"comment"`
	ReviewerName        string    `json:"reviewer_name"`
	Status              string    `json:"status"`
	CreatedAt           time.Time `json:"created_at"`
}

type AdminReviewFilter struct {
	Status      string
	Q           string
	ProductType string
	ProductID   string
}

type ProductStats struct {
	SoldCount   int
	RatingAvg   float64
	RatingCount int
}
