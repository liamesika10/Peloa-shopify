-- Shoot configuration carried by each job.
ALTER TABLE "Job" ADD COLUMN "shootType" TEXT NOT NULL DEFAULT 'product';
ALTER TABLE "Job" ADD COLUMN "style" TEXT NOT NULL DEFAULT 'clean';
ALTER TABLE "Job" ADD COLUMN "angle" TEXT NOT NULL DEFAULT 'front-full';

-- One row per delivered image, so a batch can be reviewed before publishing.
CREATE TABLE "JobImage" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "jobId" TEXT NOT NULL,
    "sourceUrl" TEXT NOT NULL,
    "shopifyFileId" TEXT,
    "published" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "JobImage_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "JobImage_jobId_idx" ON "JobImage"("jobId");
