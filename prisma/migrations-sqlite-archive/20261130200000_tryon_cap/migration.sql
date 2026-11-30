-- A ceiling, in credits per calendar month, on what shopper try-ons may spend.
-- NULL means no ceiling.
ALTER TABLE "Merchant" ADD COLUMN "tryOnCap" INTEGER;

-- What the current month's try-ons have already consumed, so the ceiling can be
-- enforced without scanning history. Keyed by shop and month.
CREATE TABLE "TryOnSpend" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "shop" TEXT NOT NULL,
    "month" TEXT NOT NULL,
    "credits" INTEGER NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX "TryOnSpend_shop_month_key" ON "TryOnSpend"("shop", "month");
