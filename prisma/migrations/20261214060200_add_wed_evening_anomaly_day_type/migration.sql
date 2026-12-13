-- AlterTable
ALTER TABLE `youtube_shorts_job`
    MODIFY `day_type` ENUM(
      'MON_TRIVIA',
      'MON_EVENING_TREND',
      'TUE_TRIVIA',
      'TUE_EVENING_BACKTEST',
      'WED_TRIVIA',
      'WED_EVENING_FACTCHECK',
      'WED_EVENING_ANOMALY',
      'THU_TRIVIA',
      'THU_EVENING_SIGNAL',
      'FRI_RECOMMEND',
      'FRI_PREMIUM_ANALYSIS',
      'SAT_WEATHER',
      'SAT_USER_WINNERS',
      'SUN_REVIEW',
      'SUN_WINNING_PREMIUM'
    ) NOT NULL;
