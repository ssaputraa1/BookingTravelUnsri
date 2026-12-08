-- Bersihkan baris Booking lama sebelum perubahan enum status & penambahan kolom NOT NULL
DELETE FROM `Booking`;

-- AlterTable
ALTER TABLE `Booking` ADD COLUMN `bagianSupir` INTEGER NOT NULL,
    ADD COLUMN `expiresAt` DATETIME(3) NOT NULL,
    ADD COLUMN `hargaPerKursi` INTEGER NOT NULL,
    ADD COLUMN `komisi` INTEGER NOT NULL,
    ADD COLUMN `totalBayar` INTEGER NOT NULL,
    MODIFY `status` ENUM('MENUNGGU_BAYAR', 'LUNAS', 'SELESAI', 'DIBATALKAN', 'KEDALUWARSA') NOT NULL DEFAULT 'MENUNGGU_BAYAR';

-- CreateTable
CREATE TABLE `Payment` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `bookingId` INTEGER NOT NULL,
    `kodeQris` VARCHAR(191) NOT NULL,
    `nominal` INTEGER NOT NULL,
    `status` ENUM('MENUNGGU', 'BERHASIL', 'KEDALUWARSA', 'DIREFUND') NOT NULL DEFAULT 'MENUNGGU',
    `paidAt` DATETIME(3) NULL,
    `refundedAt` DATETIME(3) NULL,

    UNIQUE INDEX `Payment_bookingId_key`(`bookingId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Withdrawal` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `driverId` INTEGER NOT NULL,
    `jumlah` INTEGER NOT NULL,
    `status` ENUM('DIAJUKAN', 'DISETUJUI', 'DITOLAK') NOT NULL DEFAULT 'DIAJUKAN',
    `requestedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `processedAt` DATETIME(3) NULL,
    `processedById` INTEGER NULL,

    INDEX `Withdrawal_driverId_status_idx`(`driverId`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `LedgerEntry` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `akun` ENUM('PLATFORM_KAS', 'SUPIR_TERTAHAN', 'SUPIR_TERSEDIA', 'KOMISI_TERTAHAN', 'KOMISI_PLATFORM') NOT NULL,
    `driverId` INTEGER NULL,
    `bookingId` INTEGER NULL,
    `withdrawalId` INTEGER NULL,
    `jumlah` INTEGER NOT NULL,
    `keterangan` VARCHAR(255) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `LedgerEntry_akun_driverId_bookingId_idx`(`akun`, `driverId`, `bookingId`),
    INDEX `LedgerEntry_driverId_idx`(`driverId`),
    INDEX `LedgerEntry_bookingId_idx`(`bookingId`),
    INDEX `LedgerEntry_withdrawalId_idx`(`withdrawalId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `Booking_tripId_userId_status_idx` ON `Booking`(`tripId`, `userId`, `status`);

-- CreateIndex
CREATE INDEX `Booking_status_expiresAt_idx` ON `Booking`(`status`, `expiresAt`);

-- AddForeignKey
ALTER TABLE `Payment` ADD CONSTRAINT `Payment_bookingId_fkey` FOREIGN KEY (`bookingId`) REFERENCES `Booking`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Withdrawal` ADD CONSTRAINT `Withdrawal_driverId_fkey` FOREIGN KEY (`driverId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Withdrawal` ADD CONSTRAINT `Withdrawal_processedById_fkey` FOREIGN KEY (`processedById`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `LedgerEntry` ADD CONSTRAINT `LedgerEntry_driverId_fkey` FOREIGN KEY (`driverId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `LedgerEntry` ADD CONSTRAINT `LedgerEntry_bookingId_fkey` FOREIGN KEY (`bookingId`) REFERENCES `Booking`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `LedgerEntry` ADD CONSTRAINT `LedgerEntry_withdrawalId_fkey` FOREIGN KEY (`withdrawalId`) REFERENCES `Withdrawal`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
