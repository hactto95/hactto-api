-- AlterTable
ALTER TABLE `post`
    ADD COLUMN `ai_post_type` VARCHAR(30) NULL,
    ADD COLUMN `ai_metadata` LONGTEXT NULL;

-- CreateIndex
CREATE INDEX `post_lotto_round_category_is_ai_ai_post_type_idx` ON `post`(`lotto_round`, `category`, `is_ai`, `ai_post_type`);
