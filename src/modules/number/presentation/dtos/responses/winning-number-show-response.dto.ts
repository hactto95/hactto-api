import { Exclude, Expose, Transform } from 'class-transformer';
import { WinningNumberPrizeInfo } from '../../../domain/aggregates/winning-number.entity';

@Exclude()
export class WinningNumberShowResponseDto {
  @Expose()
  episode: number;

  @Expose()
  @Transform(({ obj }) => obj.getNumberArray())
  numbers: number[];

  @Expose()
  isDrawn: boolean;

  @Expose()
  prizeInfo?: WinningNumberPrizeInfo | null;

  @Expose()
  analysis?: any;
}
