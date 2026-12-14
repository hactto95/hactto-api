import { ExecutableCommand } from './executable-command';
import { UltraPremiumType } from '../../../enums/ultra-premium-type';
import {
  PremiumExecutionContext,
  PremiumFunction,
  PremiumResult,
} from '../../../strategies/premium/core/premium-types';
import { anomalyRegimeUltraPremium } from '../../../strategies/ultra-premium/anomaly-regime-ultra-premium';
import { temporalResonanceUltraPremium } from '../../../strategies/ultra-premium/temporal-resonance-ultra-premium';

export class UltraPremiumCommand implements ExecutableCommand {
  private static registry: Record<UltraPremiumType, PremiumFunction> = {
    [UltraPremiumType.ANOMALY_REGIME_ULTRA_PREMIUM]: anomalyRegimeUltraPremium,
    [UltraPremiumType.TEMPORAL_RESONANCE_ULTRA_PREMIUM]:
      temporalResonanceUltraPremium,
  };

  constructor(
    private readonly type: `${UltraPremiumType}`,
    private readonly data: number[][],
    private readonly ctx?: Partial<PremiumExecutionContext>,
  ) {}

  async executeWithInsight(): Promise<PremiumResult> {
    const algorithm =
      UltraPremiumCommand.registry[this.type as UltraPremiumType];
    if (!algorithm) {
      throw new Error(`Unsupported ultra-premium algorithm: ${this.type}`);
    }
    return await algorithm(this.data, this.ctx);
  }

  async execute(): Promise<number[]> {
    const res = await this.executeWithInsight();
    return res.numbers;
  }
}
