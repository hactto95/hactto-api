import { CronExpression } from '@nestjs/schedule';

export const HacttoCronExpression = {
  ...({} as typeof CronExpression),
  MONDAY_AT_9AM: '0 0 9 * * 1',
  MONDAY_AT_2PM: '0 0 14 * * 1',
  TUESDAY_AT_9AM: '0 0 9 * * 2',
  TUESDAY_AT_2PM: '0 0 14 * * 2',
  WEDNESDAY_AT_9AM: '0 0 9 * * 3',
  WEDNESDAY_AT_2PM: '0 0 14 * * 3',
  THURSDAY_AT_9AM: '0 0 9 * * 4',
  THURSDAY_AT_2PM: '0 0 14 * * 4',
  FRIDAY_AT_9AM: '0 0 9 * * 5',
  SATURDAY_AT_9_30AM: '0 30 9 * * 6',
  SATURDAY_AT_2PM: '0 0 14 * * 6',
  SATURDAY_AT_9PM: '0 0 21 * * 6',
  SATURDAY_AT_10PM: '0 0 22 * * 6',
  SUNDAY_AT_3AM: '0 0 03 * * 7',
  SUNDAY_AT_9_30AM: '0 30 9 * * 0',
  SUNDAY_AT_10AM: '0 0 10 * * 0',
  SUNDAY_AT_1PM: '0 0 13 * * 0',
  SUNDAY_AT_2PM: '0 0 14 * * 0',
  SUNDAY_AT_3PM: '0 0 15 * * 0',
};
