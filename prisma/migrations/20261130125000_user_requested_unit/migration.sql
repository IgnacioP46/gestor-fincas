-- AlterTable
ALTER TABLE "User" ADD COLUMN     "requestedUnitId" TEXT;

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_requestedUnitId_fkey" FOREIGN KEY ("requestedUnitId") REFERENCES "Unit"("id") ON DELETE SET NULL ON UPDATE CASCADE;
