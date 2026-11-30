import { CommandHandler, EventPublisher, ICommandHandler } from '@nestjs/cqrs';
import { FetchAlgorithmCommand } from '../commands/fetch-algorithm.command';
import { getAlgorithm } from '../../domain/services/executor/get-algorithm';
import { Inject } from '@nestjs/common';
import {
  ALGORITHM_REPOSITORY_TOKEN,
  IAlgorithmRepository,
} from '../../domain/ports/algorithm.port';
import { DomainAlgorithm } from '../../domain/aggregates/algorithm.entity';
import { RedisService } from '../../../../helpers/redis/application/redis.service';
import { getAlgorithmDisplayInfo } from '../../domain/constants/algorithm-display-names';

@CommandHandler(FetchAlgorithmCommand)
export class FetchAlgorithmHandler implements ICommandHandler<FetchAlgorithmCommand> {
  constructor(
    @Inject(ALGORITHM_REPOSITORY_TOKEN)
    private readonly algorithmRepository: IAlgorithmRepository,
    private readonly redisService: RedisService,
    private readonly publisher: EventPublisher,
  ) {}

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async execute(command: FetchAlgorithmCommand): Promise<void> {
    await this.redisService.del('algorithm:all');
    await this.redisService.del('algorithm:all:averages-list');
    const hacttoAlgorithms = getAlgorithm();

    for (const hacttoAlgorithm of hacttoAlgorithms) {
      const displayInfo = getAlgorithmDisplayInfo(hacttoAlgorithm.type);
      const algorithmEntity = new DomainAlgorithm(
        hacttoAlgorithm.type,
        hacttoAlgorithm.complexity,
        displayInfo.name,
        displayInfo.description,
        hacttoAlgorithm.tier,
      );

      const algorithm = this.publisher.mergeObjectContext(algorithmEntity);

      await this.algorithmRepository.upsert(algorithm);
      await this.redisService.del(`algorithm:${hacttoAlgorithm.type}`);

      algorithm.upserted();

      algorithm.commit();
    }
  }
}
