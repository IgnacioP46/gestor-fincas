-- CreateTable
CREATE TABLE "InspectionType" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "intervalMonths" INTEGER,
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InspectionType_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Inspection" (
    "id" TEXT NOT NULL,
    "communityId" TEXT NOT NULL,
    "typeId" TEXT NOT NULL,
    "lastDate" TIMESTAMP(3),
    "nextDate" TIMESTAMP(3),
    "supplierId" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Inspection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InspectionDocument" (
    "id" TEXT NOT NULL,
    "inspectionId" TEXT NOT NULL,
    "originalName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "storagePath" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InspectionDocument_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InspectionAlert" (
    "id" TEXT NOT NULL,
    "inspectionId" TEXT NOT NULL,
    "nextDate" TIMESTAMP(3) NOT NULL,
    "milestone" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "sentTo" TEXT,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InspectionAlert_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "InspectionType_name_key" ON "InspectionType"("name");

-- CreateIndex
CREATE INDEX "Inspection_nextDate_idx" ON "Inspection"("nextDate");

-- CreateIndex
CREATE UNIQUE INDEX "Inspection_communityId_typeId_key" ON "Inspection"("communityId", "typeId");

-- CreateIndex
CREATE UNIQUE INDEX "InspectionAlert_inspectionId_nextDate_milestone_key" ON "InspectionAlert"("inspectionId", "nextDate", "milestone");

-- AddForeignKey
ALTER TABLE "Inspection" ADD CONSTRAINT "Inspection_communityId_fkey" FOREIGN KEY ("communityId") REFERENCES "Community"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Inspection" ADD CONSTRAINT "Inspection_typeId_fkey" FOREIGN KEY ("typeId") REFERENCES "InspectionType"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Inspection" ADD CONSTRAINT "Inspection_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InspectionDocument" ADD CONSTRAINT "InspectionDocument_inspectionId_fkey" FOREIGN KEY ("inspectionId") REFERENCES "Inspection"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InspectionAlert" ADD CONSTRAINT "InspectionAlert_inspectionId_fkey" FOREIGN KEY ("inspectionId") REFERENCES "Inspection"("id") ON DELETE CASCADE ON UPDATE CASCADE;
