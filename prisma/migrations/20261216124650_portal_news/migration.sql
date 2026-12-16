-- CreateTable
CREATE TABLE "PortalSeen" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "section" TEXT NOT NULL,
    "seenAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PortalSeen_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PortalSeen_ownerId_section_key" ON "PortalSeen"("ownerId", "section");

-- AddForeignKey
ALTER TABLE "PortalSeen" ADD CONSTRAINT "PortalSeen_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "Owner"("id") ON DELETE CASCADE ON UPDATE CASCADE;
