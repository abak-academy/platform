package model

import "time"

// ProductSpec is one row of the product specification table shown on the
// storefront. Label travels with the value so rendering never needs to look up
// a field catalogue, and so operator-added custom rows render like any other.
type ProductSpec struct {
	Key   string `json:"key"`
	Label string `json:"label"`
	Value string `json:"value"`
}

type ProductRelation struct {
	ID    string `json:"id"`
	Title string `json:"title"`
}

// ProductAgreementCheckbox is one checkout agreement row for a product; its ID stays stable so an order snapshot can reference it after the product's copy changes.
type ProductAgreementCheckbox struct {
	ID    string `json:"id"`
	Title string `json:"title"`
	Body  string `json:"body"`
}

type Product struct {
	ID                  string                     `json:"id"`
	Type                string                     `json:"type"`
	Name                string                     `json:"name"`
	Description         string                     `json:"description"`
	Price               int64                      `json:"price"`
	Stock               int                        `json:"stock"`
	StockLimited        bool                       `json:"stock_limited"`
	Status              string                     `json:"status"`
	WeightGrams         int                        `json:"weight_grams"`
	ImageURL            string                     `json:"image_url"`
	Specs               []ProductSpec              `json:"specs"`
	AgreementCheckboxes []ProductAgreementCheckbox `json:"agreement_checkboxes"`
	WeightGramsSet      bool                       `json:"-"`
	ImageURLSet         bool                       `json:"-"`
	CourseIDs           []string                   `json:"course_ids"`
	ExamIDs             []string                   `json:"exam_ids"`
	Relations           []ProductRelation          `json:"relations,omitempty"`
	// AvailableFrom/AvailableUntil bound the marketplace listing window. NULL on
	// either side means unbounded on that side. The *Set flags mark whether an
	// update request touched the field, so an omitted field preserves the
	// existing value instead of clobbering it to NULL.
	AvailableFrom     *time.Time `json:"available_from"`
	AvailableUntil    *time.Time `json:"available_until"`
	AvailableFromSet  bool       `json:"-"`
	AvailableUntilSet bool       `json:"-"`
	// GroupingID is the product_grouping this product belongs to, or nil when
	// ungrouped. GroupingOrder only has meaning while grouped: it is the
	// product's position within that grouping's display order.
	GroupingID    *string `json:"grouping_id"`
	GroupingOrder int     `json:"grouping_order"`
	// Stages (SD/SMP/SMA) and the grade range structure an edition's level.
	Stages   []string `json:"stages"`
	GradeMin *int     `json:"grade_min"`
	GradeMax *int     `json:"grade_max"`
	// SoldCount/RatingAvg/RatingCount are filled only on public reads.
	SoldCount   int       `json:"sold_count"`
	RatingAvg   float64   `json:"rating_avg"`
	RatingCount int       `json:"rating_count"`
	CreatedAt   time.Time `json:"created_at"`
	UpdatedAt   time.Time `json:"updated_at"`
}

const (
	PartnerScopeNone     = "none"
	PartnerScopeAll      = "all"
	PartnerScopeSelected = "selected"
)

// PartnerAccess is product.partner_access: which Mitra may see and order the
// product. No value at all is the same as scope "none".
type PartnerAccess struct {
	Scope string   `json:"scope"`
	IDs   []string `json:"ids"`
}
