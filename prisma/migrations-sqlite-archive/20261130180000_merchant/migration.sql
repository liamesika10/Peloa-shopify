-- Contact details for the merchant behind a shop, seeded from Shopify at
-- install and confirmed by the merchant before their first purchase.
CREATE TABLE "Merchant" (
    "shop" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT,
    "phone" TEXT,
    "confirmedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
