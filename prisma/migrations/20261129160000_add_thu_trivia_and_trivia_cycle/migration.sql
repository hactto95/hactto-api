-- AlterTable
ALTER TABLE `youtube_shorts_job`
    MODIFY `day_type` ENUM('TUE_TRIVIA', 'THU_TRIVIA', 'FRI_RECOMMEND', 'SUN_REVIEW') NOT NULL,
    ADD COLUMN `trivia_cycle` INTEGER NOT NULL DEFAULT 1 AFTER `trivia_id`;

-- CreateIndex
CREATE INDEX `youtube_shorts_job_day_type_trivia_cycle_idx` ON `youtube_shorts_job`(`day_type`, `trivia_cycle`);
