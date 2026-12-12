-- AlterTable
ALTER TABLE `post`
    ADD COLUMN `verification_type` ENUM('QR', 'ONLINE_OCR') NULL;
