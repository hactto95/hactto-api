import { Algorithm } from '../../../../generated/prisma/client';
import { DomainAlgorithm } from '../../domain/aggregates/algorithm.entity';
import { AlgorithmTier } from '../../domain/constants/algorithm-metadata';

export class InfraAlgorithmMapper {
  static toEntity(raw: Algorithm): DomainAlgorithm {
    const tier: AlgorithmTier =
      raw.tier === 'ULTRA_PREMIUM' || raw.type.endsWith('_ULTRA_PREMIUM')
        ? 'ULTRA_PREMIUM'
        : raw.tier === 'PREMIUM' || raw.type.endsWith('_PREMIUM')
          ? 'PREMIUM'
          : 'STANDARD';
    return new DomainAlgorithm(
      raw.type,
      raw.complexity,
      raw.name ?? undefined,
      raw.description ?? undefined,
      tier,
    );
  }

  static toPersistence(entity: DomainAlgorithm): Algorithm {
    return {
      type: entity.type,
      name: entity.name ?? null,
      complexity: entity.complexity,
      tier: entity.isUltraPremium()
        ? 'ULTRA_PREMIUM'
        : entity.isPremium()
          ? 'PREMIUM'
          : 'STANDARD',
      description: entity.description ?? null,
    };
  }
}
