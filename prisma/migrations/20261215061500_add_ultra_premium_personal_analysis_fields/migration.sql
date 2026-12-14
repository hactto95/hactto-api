-- AlterTable
ALTER TABLE `personal_analysis`
    ADD COLUMN `is_ultra_premium` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `ultra_analysis` TEXT NULL;
