-- AlterTable
ALTER TABLE `youtube_shorts_job`
    MODIFY `day_type` ENUM(
      'MON_TRIVIA',
      'MON_EVENING_TREND',
      'TUE_TRIVIA',
      'TUE_EVENING_BACKTEST',
      'WED_TRIVIA',
      'WED_EVENING_FACTCHECK',
      'THU_TRIVIA',
      'THU_EVENING_SIGNAL',
      'FRI_RECOMMEND',
      'FRI_PREMIUM_ANALYSIS',
      'SAT_WEATHER',
      'SUN_REVIEW'
    ) NOT NULL,
    ADD COLUMN `source_job_id` VARCHAR(100) NULL,
    ADD COLUMN `topic_key` VARCHAR(80) NULL;

-- CreateIndex
CREATE INDEX `youtube_shorts_job_day_type_topic_key_idx` ON `youtube_shorts_job`(`day_type`, `topic_key`);

-- CreateIndex
CREATE INDEX `youtube_shorts_job_source_job_id_idx` ON `youtube_shorts_job`(`source_job_id`);
