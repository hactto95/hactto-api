import { WeightsType } from '../../enums/weights-type';
import { WeightsComplexityMap } from '../../constants/weights-complexity-map';
import { FrequencyType } from '../../enums/frequency-type';
import { FrequencyComplexityMap } from '../../constants/frequency-complexity-map';
import { BalanceType } from '../../enums/balance-type';
import { BalanceComplexityMap } from '../../constants/balance-complexity-map';
import { PremiumType } from '../../enums/premium-type';
import { PremiumComplexityMap } from '../../constants/premium-complexity-map';
import { UltraPremiumType } from '../../enums/ultra-premium-type';
import { UltraPremiumComplexityMap } from '../../constants/ultra-premium-complexity-map';
import { AlgorithmTier } from '../../constants/algorithm-metadata';

export function getAlgorithm(): {
  type: string;
  complexity: number;
  tier: AlgorithmTier;
}[] {
  const weightsTypes: WeightsType[] = Object.values(WeightsType);
  const weightsTypesData = weightsTypes.map((type) => ({
    type,
    complexity: WeightsComplexityMap[type].complexity,
    tier: 'STANDARD' as AlgorithmTier,
  }));
  const frequencyTypes: FrequencyType[] = Object.values(FrequencyType);
  const frequencyTypesData = frequencyTypes.map((type) => ({
    type,
    complexity: FrequencyComplexityMap[type].complexity,
    tier: 'STANDARD' as AlgorithmTier,
  }));
  const balanceTypes: BalanceType[] = Object.values(BalanceType);
  const balanceTypesData = balanceTypes.map((type) => ({
    type,
    complexity: BalanceComplexityMap[type].complexity,
    tier: 'STANDARD' as AlgorithmTier,
  }));
  const ultraPremiumTypes: UltraPremiumType[] = Object.values(UltraPremiumType);
  const ultraPremiumTypesData = ultraPremiumTypes.map((type) => ({
    type,
    complexity: UltraPremiumComplexityMap[type].complexity,
    tier: 'ULTRA_PREMIUM' as AlgorithmTier,
  }));
  const premiumTypes: PremiumType[] = Object.values(PremiumType);
  const premiumTypesData = premiumTypes.map((type) => ({
    type,
    complexity: PremiumComplexityMap[type].complexity,
    tier: 'PREMIUM' as AlgorithmTier,
  }));

  return [
    ...ultraPremiumTypesData,
    ...premiumTypesData,
    ...weightsTypesData,
    ...frequencyTypesData,
    ...balanceTypesData,
  ];
}
