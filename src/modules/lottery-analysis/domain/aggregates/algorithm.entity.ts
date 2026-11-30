import { AggregateRoot } from '@nestjs/cqrs';
import { AlgorithmFetchedEvent } from '../events/algorithm-fetched.event';
import { AlgorithmTier } from '../constants/algorithm-metadata';

export class DomainAlgorithm extends AggregateRoot {
  constructor(
    public readonly type: string,
    public complexity: number,
    public name?: string,
    public description?: string,
    public tier: AlgorithmTier = 'STANDARD',
  ) {
    super();
  }

  isPremium(): boolean {
    return this.tier === 'PREMIUM' || this.type.endsWith('_PREMIUM');
  }

  upserted() {
    this.apply(new AlgorithmFetchedEvent(this.type));
  }

  updated() {
    this.apply(new AlgorithmFetchedEvent(this.type));
  }
}
