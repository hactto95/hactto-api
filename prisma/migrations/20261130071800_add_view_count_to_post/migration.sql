-- AlterTable
ALTER TABLE `post` ADD COLUMN `view_count` INTEGER NOT NULL DEFAULT 0;

-- CreateIndex
CREATE INDEX `post_category_view_count_created_at_idx` ON `post`(`category`, `view_count`, `created_at`);
