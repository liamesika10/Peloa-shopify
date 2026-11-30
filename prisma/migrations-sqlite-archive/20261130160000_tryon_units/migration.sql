-- Try-ons cost a fraction of a credit, so count them until one credit is due.
ALTER TABLE "Wallet" ADD COLUMN "tryOnUnits" INTEGER NOT NULL DEFAULT 0;

-- Per-shopper daily usage, keyed by the browser id the storefront sends.
CREATE TABLE "TryOnUsage" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "shop" TEXT NOT NULL,
    "visitorId" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX "TryOnUsage_shop_visitorId_day_key" ON "TryOnUsage"("shop", "visitorId", "day");
