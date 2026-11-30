-- One row per completed Shopify charge, keyed by the charge id, so reloading
-- the billing return URL cannot credit the same purchase twice.
CREATE TABLE "Purchase" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "shop" TEXT NOT NULL,
    "plan" TEXT NOT NULL,
    "images" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "Purchase_shop_idx" ON "Purchase"("shop");
