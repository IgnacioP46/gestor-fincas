-- DropIndex
DROP INDEX "Owner_dni_key";

-- CreateTable
CREATE TABLE "AccountSheet" (
    "id" TEXT NOT NULL,
    "communityId" TEXT NOT NULL,
    "unitId" TEXT,
    "title" TEXT NOT NULL,
    "year" INTEGER,
    "visibility" "Visibility" NOT NULL DEFAULT 'ADMIN_ONLY',
    "columns" JSONB NOT NULL,
    "rows" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AccountSheet_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "AccountSheet" ADD CONSTRAINT "AccountSheet_communityId_fkey" FOREIGN KEY ("communityId") REFERENCES "Community"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AccountSheet" ADD CONSTRAINT "AccountSheet_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;
