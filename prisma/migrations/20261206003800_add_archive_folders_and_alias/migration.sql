-- AlterTable
ALTER TABLE `prediction` ADD COLUMN `alias` VARCHAR(40) NULL;

-- AlterTable
ALTER TABLE `personal_prediction` ADD COLUMN `alias` VARCHAR(40) NULL;

-- CreateIndex
CREATE INDEX `personal_prediction_user_id_episode_idx` ON `personal_prediction`(`user_id`, `episode`);

-- AlterTable
ALTER TABLE `personal_analysis` ADD COLUMN `upgraded_at` DATETIME(3) NULL;

-- CreateTable
CREATE TABLE `archive_folder` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` VARCHAR(191) NOT NULL,
    `parent_id` INTEGER NULL,
    `name` VARCHAR(30) NOT NULL,
    `color` VARCHAR(20) NOT NULL DEFAULT 'cyan',
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `archive_folder_user_id_parent_id_name_idx`(`user_id`, `parent_id`, `name`),
    INDEX `archive_folder_user_id_parent_id_sort_order_idx`(`user_id`, `parent_id`, `sort_order`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `archive_folder_item` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `folder_id` INTEGER NOT NULL,
    `user_id` VARCHAR(191) NOT NULL,
    `item_type` VARCHAR(16) NOT NULL,
    `prediction_id` INTEGER NULL,
    `personal_prediction_id` INTEGER NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `archive_folder_item_user_id_folder_id_idx`(`user_id`, `folder_id`),
    INDEX `archive_folder_item_user_id_item_type_idx`(`user_id`, `item_type`),
    UNIQUE INDEX `archive_folder_item_folder_id_prediction_id_key`(`folder_id`, `prediction_id`),
    UNIQUE INDEX `archive_folder_item_folder_id_personal_prediction_id_key`(`folder_id`, `personal_prediction_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `archive_folder` ADD CONSTRAINT `archive_folder_parent_id_fkey` FOREIGN KEY (`parent_id`) REFERENCES `archive_folder`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `archive_folder_item` ADD CONSTRAINT `archive_folder_item_folder_id_fkey` FOREIGN KEY (`folder_id`) REFERENCES `archive_folder`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `archive_folder_item` ADD CONSTRAINT `archive_folder_item_prediction_id_fkey` FOREIGN KEY (`prediction_id`) REFERENCES `prediction`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `archive_folder_item` ADD CONSTRAINT `archive_folder_item_personal_prediction_id_fkey` FOREIGN KEY (`personal_prediction_id`) REFERENCES `personal_prediction`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
