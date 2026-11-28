import { ShortsDayType } from '../../../../generated/prisma/client';

export class GenerateShortsJobCommand {
  constructor(
    public readonly dayType: ShortsDayType,
    public readonly episode?: number,
    public readonly force: boolean = false,
  ) {}
}
