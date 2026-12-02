-- AlterTable
ALTER TABLE `youtube_shorts_job`
    MODIFY `day_type` ENUM('MON_TRIVIA', 'TUE_TRIVIA', 'WED_TRIVIA', 'THU_TRIVIA', 'FRI_RECOMMEND', 'SAT_WEATHER', 'SUN_REVIEW') NOT NULL;

-- CreateTable
CREATE TABLE `episode_weather` (
    `episode` INTEGER NOT NULL,
    `draw_date` VARCHAR(10) NOT NULL,
    `station_id` VARCHAR(10) NOT NULL DEFAULT '108',
    `avg_temp` DOUBLE NOT NULL,
    `min_temp` DOUBLE NOT NULL,
    `max_temp` DOUBLE NOT NULL,
    `precipitation` DOUBLE NOT NULL DEFAULT 0,
    `avg_humidity` DOUBLE NOT NULL,
    `avg_wind_speed` DOUBLE NOT NULL,
    `avg_cloud_cover` DOUBLE NULL,
    `sky_code` ENUM('CLEAR', 'PARTLY_CLOUDY', 'OVERCAST') NOT NULL,
    `condition` ENUM('CLEAR', 'CLOUDY', 'RAIN', 'SNOW') NOT NULL,
    `phenomena` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `episode_weather_draw_date_idx`(`draw_date`),
    INDEX `episode_weather_condition_avg_temp_idx`(`condition`, `avg_temp`),
    PRIMARY KEY (`episode`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `episode_weather` ADD CONSTRAINT `episode_weather_episode_fkey` FOREIGN KEY (`episode`) REFERENCES `winning_number`(`episode`) ON DELETE CASCADE ON UPDATE CASCADE;
