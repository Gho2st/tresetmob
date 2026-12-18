-- CreateTable
CREATE TABLE "DiscountCode" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "value" INTEGER NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "minOrderCents" INTEGER,
    "usageLimit" INTEGER,
    "usedCount" INTEGER NOT NULL DEFAULT 0,
    "validUntil" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DiscountCode_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DiscountCode_code_key" ON "DiscountCode"("code");

-- Kody, które do tej pory były wpisane na sztywno w lib/discounts.ts —
-- przenosimy je, żeby działały dalej i dało się je wyłączyć z panelu.
INSERT INTO "DiscountCode" ("id", "code", "type", "value") VALUES
    ('kod_witaj10', 'WITAJ10', 'percent', 10),
    ('kod_treset20', 'TRESET20', 'amount', 2000);
