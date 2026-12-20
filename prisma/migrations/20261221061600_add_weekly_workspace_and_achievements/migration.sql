-- AlterTable
ALTER TABLE `user`
    ADD COLUMN `equipped_badge_key` VARCHAR(50) NULL,
    ADD COLUMN `weekly_budget` INTEGER NULL;

-- CreateTable
CREATE TABLE `weekly_portfolio_item` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` VARCHAR(8) NOT NULL,
    `target_episode` INTEGER NOT NULL,
    `numbers` JSON NOT NULL,
    `combo_key` VARCHAR(32) NOT NULL,
    `source` VARCHAR(20) NOT NULL DEFAULT 'MANUAL',
    `algorithm_key` VARCHAR(60) NULL,
    `is_purchased` BOOLEAN NOT NULL DEFAULT false,
    `memo` VARCHAR(120) NULL,
    `matched_rank` INTEGER NULL,
    `matched_count` INTEGER NULL,
    `bonus_matched` BOOLEAN NULL,
    `prize_amount` INTEGER NULL,
    `scored_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `weekly_portfolio_item_user_id_target_episode_idx`(`user_id`, `target_episode`),
    INDEX `weekly_portfolio_item_target_episode_scored_at_idx`(`target_episode`, `scored_at`),
    UNIQUE INDEX `weekly_portfolio_item_user_id_target_episode_combo_key_key`(`user_id`, `target_episode`, `combo_key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_achievement` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` VARCHAR(8) NOT NULL,
    `achievement_key` VARCHAR(50) NOT NULL,
    `progress` INTEGER NOT NULL DEFAULT 0,
    `target` INTEGER NOT NULL,
    `unlocked_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `user_achievement_user_id_unlocked_at_idx`(`user_id`, `unlocked_at`),
    UNIQUE INDEX `user_achievement_user_id_achievement_key_key`(`user_id`, `achievement_key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `weekly_portfolio_item` ADD CONSTRAINT `weekly_portfolio_item_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `user_achievement` ADD CONSTRAINT `user_achievement_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
