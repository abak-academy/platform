ALTER TABLE product_grouping
  ADD COLUMN kind TEXT NOT NULL DEFAULT 'event' CHECK (kind IN ('event','etalase'));

-- Groupings of only non-exam products (medals, merch, books) are storefront shelves, not competitions.
UPDATE product_grouping g SET kind = 'etalase', is_visible = false, participant_prefix = NULL
WHERE EXISTS (SELECT 1 FROM product p WHERE p.grouping_id = g.id)
  AND NOT EXISTS (SELECT 1 FROM product p WHERE p.grouping_id = g.id AND p.type = 'exam');

ALTER TABLE product_grouping
  ADD CONSTRAINT product_grouping_etalase_plain CHECK (kind = 'event' OR (NOT is_visible AND participant_prefix IS NULL));
