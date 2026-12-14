-- CreateTable
CREATE TABLE "Supplier" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "activity" TEXT NOT NULL,
    "agentName" TEXT,
    "phones" TEXT[],
    "emails" TEXT[],
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Supplier_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SupplierRep" (
    "id" TEXT NOT NULL,
    "supplierId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "zone" TEXT,
    "phones" TEXT[],
    "emails" TEXT[],

    CONSTRAINT "SupplierRep_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SupplierCommunity" (
    "supplierId" TEXT NOT NULL,
    "communityId" TEXT NOT NULL,
    "repId" TEXT,

    CONSTRAINT "SupplierCommunity_pkey" PRIMARY KEY ("supplierId","communityId")
);

-- AddForeignKey
ALTER TABLE "SupplierRep" ADD CONSTRAINT "SupplierRep_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplierCommunity" ADD CONSTRAINT "SupplierCommunity_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplierCommunity" ADD CONSTRAINT "SupplierCommunity_communityId_fkey" FOREIGN KEY ("communityId") REFERENCES "Community"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplierCommunity" ADD CONSTRAINT "SupplierCommunity_repId_fkey" FOREIGN KEY ("repId") REFERENCES "SupplierRep"("id") ON DELETE SET NULL ON UPDATE CASCADE;
