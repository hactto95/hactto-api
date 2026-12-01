import { ExecutableCommand } from './executable-command';
import { PremiumType } from '../../../enums/premium-type';
import {
  PremiumExecutionContext,
  PremiumFunction,
  PremiumResult,
} from '../../../strategies/premium/core/premium-types';
import { mutualInformationPremium } from '../../../strategies/premium/mutual-information-premium';
import { bayesianPremium } from '../../../strategies/premium/bayesian-premium';
import { graphNetworkPremium } from '../../../strategies/premium/graph-network-premium';
import { spectralPremium } from '../../../strategies/premium/spectral-premium';
import { evolutionaryPremium } from '../../../strategies/premium/evolutionary-premium';
import { mcmcPremium } from '../../../strategies/premium/mcmc-premium';
import { ensemblePremium } from '../../../strategies/premium/ensemble-premium';

export class PremiumCommand implements ExecutableCommand {
  private static registry: Record<PremiumType, PremiumFunction> = {
    [PremiumType.MUTUAL_INFORMATION_PREMIUM]: mutualInformationPremium,
    [PremiumType.BAYESIAN_PREMIUM]: bayesianPremium,
    [PremiumType.GRAPH_NETWORK_PREMIUM]: graphNetworkPremium,
    [PremiumType.SPECTRAL_PREMIUM]: spectralPremium,
    [PremiumType.EVOLUTIONARY_PREMIUM]: evolutionaryPremium,
    [PremiumType.MCMC_PREMIUM]: mcmcPremium,
    [PremiumType.ENSEMBLE_PREMIUM]: ensemblePremium,
  };

  constructor(
    private readonly type: `${PremiumType}`,
    private readonly data: number[][],
    private readonly ctx?: Partial<PremiumExecutionContext>,
  ) {}

  async executeWithInsight(): Promise<PremiumResult> {
    const algorithm = PremiumCommand.registry[this.type as PremiumType];
    if (!algorithm) {
      throw new Error(`Unsupported premium algorithm: ${this.type}`);
    }
    return await algorithm(this.data, this.ctx);
  }

  async execute(): Promise<number[]> {
    const res = await this.executeWithInsight();
    return res.numbers;
  }
}
