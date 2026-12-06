-- AlterTable
ALTER TABLE `post` MODIFY `content` MEDIUMTEXT NOT NULL,
    ADD COLUMN `content_format` VARCHAR(10) NOT NULL DEFAULT 'PLAIN';

-- CreateTable
CREATE TABLE `post_archive_link` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `post_id` INTEGER NOT NULL,
    `item_type` VARCHAR(20) NOT NULL,
    `item_id` INTEGER NULL,
    `episode` INTEGER NOT NULL,
    `numbers` VARCHAR(60) NOT NULL,
    `alias` VARCHAR(100) NULL,
    `algorithm_name` VARCHAR(100) NULL,
    `algorithm_tier` VARCHAR(30) NULL,
    `is_premium` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `post_archive_link_post_id_idx`(`post_id`),
    INDEX `post_archive_link_episode_idx`(`episode`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `post_archive_link` ADD CONSTRAINT `post_archive_link_post_id_fkey` FOREIGN KEY (`post_id`) REFERENCES `post`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
