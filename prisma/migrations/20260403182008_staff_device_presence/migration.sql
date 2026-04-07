-- CreateTable
CREATE TABLE "staff_device_presence" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "shopId" INTEGER NOT NULL,
    "deviceId" TEXT NOT NULL,
    "ip" TEXT,
    "deviceLabel" TEXT,
    "lastActiveAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "staff_device_presence_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "staff_device_presence_shopId_lastActiveAt_idx" ON "staff_device_presence"("shopId", "lastActiveAt");

-- CreateIndex
CREATE UNIQUE INDEX "staff_device_presence_userId_deviceId_key" ON "staff_device_presence"("userId", "deviceId");

-- AddForeignKey
ALTER TABLE "staff_device_presence" ADD CONSTRAINT "staff_device_presence_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_device_presence" ADD CONSTRAINT "staff_device_presence_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;
