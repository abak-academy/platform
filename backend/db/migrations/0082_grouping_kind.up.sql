ALTER TABLE product_grouping
  ADD COLUMN kind TEXT NOT NULL DEFAULT 'event' CHECK (kind IN ('event','etalase'));

-- Groupings of only non-exam products (medals, merch, books) are storefront shelves, not competitions.
-- A landing-visible or scheduled grouping is a real event that just has no exam product yet: left for manual review.
WITH converted AS (
  UPDATE product_grouping g SET kind = 'etalase', participant_prefix = NULL
  WHERE NOT g.is_visible
    AND EXISTS (SELECT 1 FROM product p WHERE p.grouping_id = g.id)
    AND NOT EXISTS (SELECT 1 FROM product p WHERE p.grouping_id = g.id AND p.type = 'exam')
    AND NOT EXISTS (SELECT 1 FROM product_grouping_schedule s WHERE s.grouping_id = g.id)
  RETURNING g.id
)
UPDATE exam_registration SET card_key = NULL
WHERE card_key IS NOT NULL AND exam_id IN (
  SELECT pe.exam_id FROM product_exam pe JOIN product p ON p.id = pe.product_id
  WHERE p.grouping_id IN (SELECT id FROM converted));

ALTER TABLE product_grouping
  ADD CONSTRAINT product_grouping_etalase_plain CHECK (kind = 'event' OR (NOT is_visible AND participant_prefix IS NULL));
