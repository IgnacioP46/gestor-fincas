-- DropForeignKey
ALTER TABLE "Document" DROP CONSTRAINT "Document_unitId_fkey";

-- AddForeignKey
ALTER TABLE "Document" ADD CONSTRAINT "Document_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;
