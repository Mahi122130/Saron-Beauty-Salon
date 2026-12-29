-- AlterTable
ALTER TABLE "Payment" ADD COLUMN     "checkedAt" TIMESTAMPTZ(3),
ADD COLUMN     "checkoutUrl" TEXT,
ADD COLUMN     "refundAskedAt" TIMESTAMPTZ(3),
ADD COLUMN     "refundError" TEXT,
ADD COLUMN     "refundRef" TEXT;

-- CreateTable
CREATE TABLE "MockCharge" (
    "txRef" TEXT NOT NULL,
    "amountSantim" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "returnUrl" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MockCharge_pkey" PRIMARY KEY ("txRef")
);
