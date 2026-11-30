-- A shop-wide shoot. It fans out into ordinary jobs; the batch only groups them
-- so the merchant can watch one shoot rather than twenty separate ones.
CREATE TABLE "Batch" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "shop" TEXT NOT NULL,
    "brief" TEXT NOT NULL,
    "backgrounds" TEXT NOT NULL,
    "perProduct" INTEGER NOT NULL,
    "productCount" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "Batch_shop_idx" ON "Batch"("shop");

-- SQLite cannot add a foreign key to an existing table, so the column is added
-- plain and the relation is enforced by Prisma rather than by the database.
ALTER TABLE "Job" ADD COLUMN "batchId" TEXT;
CREATE INDEX "Job_batchId_idx" ON "Job"("batchId");
