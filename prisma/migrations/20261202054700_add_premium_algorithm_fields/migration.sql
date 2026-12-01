-- AlterTable
ALTER TABLE `algorithm` ADD COLUMN `tier` VARCHAR(191) NOT NULL DEFAULT 'STANDARD';

-- AlterTable
ALTER TABLE `prediction` ADD COLUMN `charged_hon` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `insight` JSON NULL,
    ADD COLUMN `list_price_hon` INTEGER NOT NULL DEFAULT 0;

-- CreateIndex
CREATE INDEX `prediction_user_id_algorithm_type_created_at_idx` ON `prediction`(`user_id`, `algorithm_type`, `created_at`);

-- Backfill existing predictions with algorithm complexity snapshot
UPDATE `prediction` p
INNER JOIN `algorithm` a ON p.`algorithm_type` = a.`type`
SET p.`charged_hon` = CASE WHEN p.`user_id` IS NOT NULL THEN a.`complexity` ELSE 0 END,
    p.`list_price_hon` = a.`complexity`
WHERE p.`list_price_hon` = 0;
