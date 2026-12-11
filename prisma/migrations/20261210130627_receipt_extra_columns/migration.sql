-- AlterTable
ALTER TABLE "Receipt" ADD COLUMN     "extraColumns" JSONB NOT NULL DEFAULT '[]';

-- AlterTable
ALTER TABLE "ReceiptEntry" ADD COLUMN     "extra" JSONB NOT NULL DEFAULT '[]';
