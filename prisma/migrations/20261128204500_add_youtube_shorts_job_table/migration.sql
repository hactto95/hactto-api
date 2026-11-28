-- CreateTable
CREATE TABLE `youtube_shorts_job` (
    `id` VARCHAR(191) NOT NULL,
    `episode` INTEGER NOT NULL,
    `day_type` ENUM('TUE_TRIVIA', 'FRI_RECOMMEND', 'SUN_REVIEW') NOT NULL,
    `status` ENUM('READY_FOR_REVIEW', 'DISPATCHED', 'RENDERING', 'UPLOADED', 'FAILED') NOT NULL DEFAULT 'READY_FOR_REVIEW',
    `title` VARCHAR(200) NOT NULL,
    `description` TEXT NOT NULL,
    `tags` TEXT NOT NULL,
    `trivia_id` VARCHAR(50) NULL,
    `recommended_games` LONGTEXT NULL,
    `review_summary` LONGTEXT NULL,
    `manifest_json` LONGTEXT NOT NULL,
    `audio_base64` LONGTEXT NULL,
    `total_frames` INTEGER NOT NULL DEFAULT 1200,
    `github_run_id` VARCHAR(100) NULL,
    `youtube_video_id` VARCHAR(100) NULL,
    `error_message` TEXT NULL,
    `scheduled_upload_at` DATETIME(3) NULL,
    `dispatched_at` DATETIME(3) NULL,
    `uploaded_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `youtube_shorts_job_episode_day_type_idx`(`episode`, `day_type`),
    INDEX `youtube_shorts_job_status_idx`(`status`),
    INDEX `youtube_shorts_job_trivia_id_idx`(`trivia_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
