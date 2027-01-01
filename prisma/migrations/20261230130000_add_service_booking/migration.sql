CREATE TABLE "ServiceBooking" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "customerId" TEXT NOT NULL,
    "carId" TEXT NOT NULL,
    "serviceName" TEXT NOT NULL,
    "startsAt" DATETIME NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'BOOKED',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ServiceBooking_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ServiceBooking_carId_fkey" FOREIGN KEY ("carId") REFERENCES "Car" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "ServiceBooking_customerId_startsAt_idx" ON "ServiceBooking"("customerId", "startsAt");
CREATE INDEX "ServiceBooking_carId_idx" ON "ServiceBooking"("carId");
CREATE UNIQUE INDEX "ServiceBooking_active_slot_key" ON "ServiceBooking"("startsAt") WHERE "status" = 'BOOKED';
