-- The whole schema as one migration. The previous nine were written by hand in
-- SQLite's dialect and will not run on Postgres; they are kept under
-- prisma/migrations-sqlite-archive for reference only. No production data
-- existed at the time of this switch, so there is nothing to carry over.

CREATE TABLE "Session" (
    "id" TEXT NOT NULL,
    "shop" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "isOnline" BOOLEAN NOT NULL DEFAULT false,
    "scope" TEXT,
    "expires" TIMESTAMP(3),
    "accessToken" TEXT NOT NULL,
    "userId" BIGINT,
    "firstName" TEXT,
    "lastName" TEXT,
    "email" TEXT,
    "accountOwner" BOOLEAN NOT NULL DEFAULT false,
    "locale" TEXT,
    "collaborator" BOOLEAN DEFAULT false,
    "emailVerified" BOOLEAN DEFAULT false,
    "refreshToken" TEXT,
    "refreshTokenExpires" TIMESTAMP(3),

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Batch" (
    "id" TEXT NOT NULL,
    "shop" TEXT NOT NULL,
    "brief" TEXT NOT NULL,
    "backgrounds" TEXT NOT NULL,
    "perProduct" INTEGER NOT NULL,
    "productCount" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Batch_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "Batch_shop_idx" ON "Batch"("shop");

CREATE TABLE "Job" (
    "id" TEXT NOT NULL,
    "shop" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "shootType" TEXT NOT NULL DEFAULT 'product',
    "background" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "style" TEXT NOT NULL DEFAULT 'clean',
    "angle" TEXT NOT NULL DEFAULT 'front-full',
    "size" TEXT NOT NULL,
    "count" INTEGER NOT NULL,
    "prompt" TEXT NOT NULL,
    "batchId" TEXT,
    "status" TEXT NOT NULL,
    "done" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Job_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "Job_batchId_idx" ON "Job"("batchId");

CREATE TABLE "JobImage" (
    "id" TEXT NOT NULL,
    "jobId" TEXT NOT NULL,
    "sourceUrl" TEXT NOT NULL,
    "shopifyFileId" TEXT,
    "published" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "JobImage_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "JobImage_jobId_idx" ON "JobImage"("jobId");

CREATE TABLE "Purchase" (
    "id" TEXT NOT NULL,
    "shop" TEXT NOT NULL,
    "plan" TEXT NOT NULL,
    "images" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Purchase_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "Purchase_shop_idx" ON "Purchase"("shop");

CREATE TABLE "TryOnUsage" (
    "id" TEXT NOT NULL,
    "shop" TEXT NOT NULL,
    "visitorId" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "TryOnUsage_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "TryOnUsage_shop_visitorId_day_key" ON "TryOnUsage"("shop", "visitorId", "day");

CREATE TABLE "Wallet" (
    "shop" TEXT NOT NULL,
    "balance" INTEGER NOT NULL DEFAULT 0,
    "tryOnUnits" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "Wallet_pkey" PRIMARY KEY ("shop")
);

CREATE TABLE "Merchant" (
    "shop" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "confirmedAt" TIMESTAMP(3),
    "tryOnCap" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Merchant_pkey" PRIMARY KEY ("shop")
);

CREATE TABLE "TryOnSpend" (
    "id" TEXT NOT NULL,
    "shop" TEXT NOT NULL,
    "month" TEXT NOT NULL,
    "credits" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "TryOnSpend_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "TryOnSpend_shop_month_key" ON "TryOnSpend"("shop", "month");

ALTER TABLE "Job" ADD CONSTRAINT "Job_batchId_fkey"
    FOREIGN KEY ("batchId") REFERENCES "Batch"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "JobImage" ADD CONSTRAINT "JobImage_jobId_fkey"
    FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE CASCADE ON UPDATE CASCADE;
