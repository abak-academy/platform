CREATE TABLE product_review (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id UUID NOT NULL REFERENCES product (id) ON DELETE CASCADE,
    user_id    UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    rating     SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment    TEXT NOT NULL DEFAULT '' CHECK (char_length(comment) <= 1000),
    status     TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('published', 'hidden')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (product_id, user_id)
);

-- The sold_count lookup on every public product read filters order_item by product.
CREATE INDEX idx_order_item_product ON order_item (product_id);

CREATE INDEX idx_product_review_product_status_created
    ON product_review (product_id, status, created_at DESC);
