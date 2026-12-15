-- AlterTable
ALTER TABLE `payment_projection`
    ADD COLUMN `product_type` VARCHAR(191) NULL,
    ADD COLUMN `original_amount` INTEGER NULL,
    ADD COLUMN `discount_amount` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `converted_paid_hon` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `refunded_amount` INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE `subscription`
    ADD COLUMN `credit_balance` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `free_until` DATETIME(3) NULL;
