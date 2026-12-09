-- Data integrity constraints and search indexes that Prisma's schema
-- language cannot express directly.

-- A listing is either a paid listing with a positive price, or a free listing
-- with no price at all. This is enforced at the database level as well as in
-- the application layer.
ALTER TABLE "Listing"
  ADD CONSTRAINT "Listing_price_by_type_check"
  CHECK (
    ("listingType" = 'SALE' AND "price" IS NOT NULL AND "price" > 0)
    OR
    ("listingType" = 'FREE' AND "price" IS NULL)
  );

ALTER TABLE "Listing"
  ADD CONSTRAINT "Listing_price_range_check"
  CHECK ("price" IS NULL OR ("price" >= 0 AND "price" <= 1000000));

-- A buyer may only have one open report per listing, while still being able
-- to report again after a previous report was resolved.
CREATE UNIQUE INDEX "Report_open_per_reporter_listing_key"
  ON "Report" ("reporterId", "listingId")
  WHERE "status" = 'OPEN';

-- Trigram indexes keep case-insensitive title/description search fast as the
-- marketplace grows.
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX "Listing_title_trgm_idx"
  ON "Listing" USING gin ("title" gin_trgm_ops);

CREATE INDEX "Listing_description_trgm_idx"
  ON "Listing" USING gin ("description" gin_trgm_ops);
