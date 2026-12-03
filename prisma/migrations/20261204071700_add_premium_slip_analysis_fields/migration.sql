-- AlterTable
ALTER TABLE `hon_event` ADD COLUMN `feature_code` VARCHAR(191) NULL;

-- CreateIndex
CREATE INDEX `hon_event_user_id_feature_code_created_at_idx` ON `hon_event`(`user_id`, `feature_code`, `created_at`);

-- AlterTable
ALTER TABLE `personal_analysis`
    ADD COLUMN `is_premium` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `premium_geometry` TEXT NULL,
    ADD COLUMN `premium_insight` TEXT NULL;

-- Update PREMIUM algorithm complexities to 5~15 HON range
UPDATE `algorithm` SET `complexity` = 5  WHERE `type` = 'MUTUAL_INFORMATION_PREMIUM';
UPDATE `algorithm` SET `complexity` = 7  WHERE `type` = 'BAYESIAN_PREMIUM';
UPDATE `algorithm` SET `complexity` = 8  WHERE `type` = 'GRAPH_NETWORK_PREMIUM';
UPDATE `algorithm` SET `complexity` = 10 WHERE `type` = 'SPECTRAL_PREMIUM';
UPDATE `algorithm` SET `complexity` = 11 WHERE `type` = 'EVOLUTIONARY_PREMIUM';
UPDATE `algorithm` SET `complexity` = 13 WHERE `type` = 'MCMC_PREMIUM';
UPDATE `algorithm` SET `complexity` = 15 WHERE `type` = 'ENSEMBLE_PREMIUM';
