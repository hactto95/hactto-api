-- AlterTable
ALTER TABLE `winning_number`
    ADD COLUMN `draw_date` VARCHAR(191) NULL,
    ADD COLUMN `total_sales_amount` BIGINT NULL,
    ADD COLUMN `rank1_win_count` INTEGER NULL,
    ADD COLUMN `rank1_win_amount` BIGINT NULL,
    ADD COLUMN `rank2_win_count` INTEGER NULL,
    ADD COLUMN `rank2_win_amount` BIGINT NULL,
    ADD COLUMN `rank3_win_count` INTEGER NULL,
    ADD COLUMN `rank3_win_amount` BIGINT NULL,
    ADD COLUMN `rank4_win_count` INTEGER NULL,
    ADD COLUMN `rank4_win_amount` BIGINT NULL,
    ADD COLUMN `rank5_win_count` INTEGER NULL,
    ADD COLUMN `rank5_win_amount` BIGINT NULL,
    ADD COLUMN `auto_win_count` INTEGER NULL,
    ADD COLUMN `manual_win_count` INTEGER NULL,
    ADD COLUMN `semi_auto_win_count` INTEGER NULL;
