-- CreateEnum
CREATE TYPE "WorkFlag" AS ENUM ('URGENT', 'PENDING', 'DONE', 'IN_PROCESS', 'REVIEW', 'NONE');

-- CreateEnum
CREATE TYPE "WorkStatus" AS ENUM ('PENDING_EXECUTION', 'PENDING_PAYMENT', 'DISPUTE', 'FINISHED');

-- CreateTable
CREATE TABLE "Work" (
    "id" TEXT NOT NULL,
    "communityId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "flag" "WorkFlag" NOT NULL DEFAULT 'NONE',
    "status" "WorkStatus" NOT NULL DEFAULT 'PENDING_EXECUTION',
    "summary" TEXT,
    "supplierId" TEXT,
    "amountCents" INTEGER,
    "notes" TEXT,
    "visibleToOwners" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Work_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WorkDocument" (
    "id" TEXT NOT NULL,
    "workId" TEXT NOT NULL,
    "originalName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "storagePath" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WorkDocument_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Work_communityId_idx" ON "Work"("communityId");

-- AddForeignKey
ALTER TABLE "Work" ADD CONSTRAINT "Work_communityId_fkey" FOREIGN KEY ("communityId") REFERENCES "Community"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Work" ADD CONSTRAINT "Work_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkDocument" ADD CONSTRAINT "WorkDocument_workId_fkey" FOREIGN KEY ("workId") REFERENCES "Work"("id") ON DELETE CASCADE ON UPDATE CASCADE;
