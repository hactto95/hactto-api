-- CreateTable
CREATE TABLE `chat_room` (
    `id` VARCHAR(191) NOT NULL,
    `slug` VARCHAR(60) NOT NULL,
    `title` VARCHAR(80) NOT NULL,
    `description` VARCHAR(255) NOT NULL,
    `topic_tag` VARCHAR(40) NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `chat_room_slug_key`(`slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `chat_message` (
    `id` VARCHAR(191) NOT NULL,
    `room_id` VARCHAR(191) NOT NULL,
    `user_id` VARCHAR(8) NULL,
    `sender_type` ENUM('USER', 'AI_MODERATOR', 'SYSTEM') NOT NULL DEFAULT 'USER',
    `message_type` ENUM('TEXT', 'LOTTO_SHARE', 'AI_DAILY_SUMMARY') NOT NULL DEFAULT 'TEXT',
    `content` TEXT NOT NULL,
    `metadata` JSON NULL,
    `round` INTEGER NULL,
    `is_blinded` BOOLEAN NOT NULL DEFAULT false,
    `deleted_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `chat_message_room_id_created_at_idx`(`room_id`, `created_at`),
    INDEX `chat_message_created_at_idx`(`created_at`),
    INDEX `chat_message_user_id_idx`(`user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `chat_ai_summary` (
    `id` VARCHAR(191) NOT NULL,
    `scope` ENUM('ROOM_DAILY', 'GLOBAL_PRE_DRAW') NOT NULL,
    `room_id` VARCHAR(191) NULL,
    `round` INTEGER NOT NULL,
    `summary_date` VARCHAR(10) NOT NULL,
    `title` VARCHAR(150) NOT NULL,
    `content` JSON NOT NULL,
    `mentioned_numbers` JSON NOT NULL,
    `source_message_count` INTEGER NOT NULL DEFAULT 0,
    `model_name` VARCHAR(80) NOT NULL,
    `prompt_tokens` INTEGER NOT NULL DEFAULT 0,
    `completion_tokens` INTEGER NOT NULL DEFAULT 0,
    `is_published` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `chat_ai_summary_scope_round_idx`(`scope`, `round`),
    INDEX `chat_ai_summary_room_id_summary_date_idx`(`room_id`, `summary_date`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `chat_room_archive` (
    `id` VARCHAR(191) NOT NULL,
    `room_id` VARCHAR(191) NULL,
    `room_title` VARCHAR(80) NOT NULL,
    `topic_tag` VARCHAR(40) NOT NULL,
    `round` INTEGER NULL,
    `message_count` INTEGER NOT NULL DEFAULT 0,
    `compressed_messages` MEDIUMBLOB NOT NULL,
    `summaries_json` JSON NOT NULL,
    `byte_size` INTEGER NOT NULL DEFAULT 0,
    `created_by` VARCHAR(60) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `chat_room_archive_created_at_idx`(`created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `chat_report` (
    `id` VARCHAR(191) NOT NULL,
    `message_id` VARCHAR(191) NULL,
    `room_id` VARCHAR(191) NOT NULL,
    `reporter_id` VARCHAR(8) NOT NULL,
    `reported_user_id` VARCHAR(8) NULL,
    `reason` ENUM('SPAM', 'ABUSE', 'ILLEGAL_TIPSTER', 'PRIVACY', 'OTHER') NOT NULL,
    `detail` VARCHAR(500) NULL,
    `context_snapshot` JSON NOT NULL,
    `status` ENUM('PENDING', 'RESOLVED', 'DISMISSED') NOT NULL DEFAULT 'PENDING',
    `resolved_by` VARCHAR(60) NULL,
    `resolved_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `chat_report_status_created_at_idx`(`status`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `chat_user_sanction` (
    `id` VARCHAR(191) NOT NULL,
    `user_id` VARCHAR(8) NOT NULL,
    `type` ENUM('MUTE', 'BAN') NOT NULL,
    `reason` VARCHAR(255) NOT NULL,
    `expires_at` DATETIME(3) NULL,
    `created_by` VARCHAR(60) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `chat_user_sanction_user_id_expires_at_idx`(`user_id`, `expires_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `chat_lounge_config` (
    `id` INTEGER NOT NULL DEFAULT 1,
    `gemini_model` VARCHAR(80) NOT NULL DEFAULT 'gemini-3.5-flash-lite',
    `thinking_level` VARCHAR(20) NOT NULL DEFAULT 'low',
    `daily_summary_cron` VARCHAR(40) NOT NULL DEFAULT '0 0 23 * * *',
    `weekly_briefing_cron` VARCHAR(40) NOT NULL DEFAULT '0 0 18 * * 6',
    `min_summary_messages` INTEGER NOT NULL DEFAULT 5,
    `message_retention_days` INTEGER NOT NULL DEFAULT 14,
    `banned_keywords_json` JSON NOT NULL,
    `system_prompt_override` TEXT NULL,
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `chat_message` ADD CONSTRAINT `chat_message_room_id_fkey` FOREIGN KEY (`room_id`) REFERENCES `chat_room`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `chat_ai_summary` ADD CONSTRAINT `chat_ai_summary_room_id_fkey` FOREIGN KEY (`room_id`) REFERENCES `chat_room`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `chat_room_archive` ADD CONSTRAINT `chat_room_archive_room_id_fkey` FOREIGN KEY (`room_id`) REFERENCES `chat_room`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `chat_report` ADD CONSTRAINT `chat_report_room_id_fkey` FOREIGN KEY (`room_id`) REFERENCES `chat_room`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
