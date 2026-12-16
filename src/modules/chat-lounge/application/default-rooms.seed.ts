import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { prisma } from '../../../libs/prisma';

export interface DefaultChatRoomDefinition {
  readonly slug: string;
  readonly title: string;
  readonly topicTag: string;
  readonly sortOrder: number;
  readonly description: string;
}

export const DEFAULT_CHAT_ROOMS: readonly DefaultChatRoomDefinition[] = [
  {
    slug: 'carryover',
    title: '이월수·이웃수 토론방',
    topicTag: '이월수',
    sortOrder: 1,
    description:
      '직전 회차 당첨번호 기반 이월수·이웃수 출현 가능성을 집중 논의하는 방입니다.',
  },
  {
    slug: 'hot-cold',
    title: '열번호·냉번호 분석방',
    topicTag: '열번호/냉번호',
    sortOrder: 2,
    description:
      '최근 빈출 번호(열번호)와 장기 미출현 번호(냉번호) 전략을 공유하는 방입니다.',
  },
  {
    slug: 'pattern-strategy',
    title: '구간·끝수·합계 전략방',
    topicTag: '패턴/전략',
    sortOrder: 3,
    description:
      '단번대~40번대 분포, 홀짝·고저 비율, 끝수·AC값 퀀트 패턴을 토론하는 방입니다.',
  },
  {
    slug: 'algorithm-pick',
    title: '알고리즘·예측 조합방',
    topicTag: '알고리즘',
    sortOrder: 4,
    description:
      'Hactto 예측 시스템 생성 조합과 백테스트 결과를 공유하고 피드백을 나누는 방입니다.',
  },
  {
    slug: 'free-lounge',
    title: '자유 예측 라운지',
    topicTag: '자유토론',
    sortOrder: 5,
    description:
      '꿈해몽, 직관 픽, 명당 이야기, 날씨·계절 패턴 등 자유롭게 소통하는 방입니다.',
  },
];

@Injectable()
export class DefaultRoomsSeedService implements OnModuleInit {
  private readonly logger = new Logger(DefaultRoomsSeedService.name);

  async onModuleInit(): Promise<void> {
    try {
      await this.seedDefaultRooms();
      await this.ensureDefaultConfig();
    } catch (error) {
      this.logger.error(
        'Failed to initialize default chat lounge rooms or config',
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  async seedDefaultRooms(): Promise<void> {
    for (const room of DEFAULT_CHAT_ROOMS) {
      await prisma.chatRoom.upsert({
        where: { slug: room.slug },
        update: {},
        create: {
          slug: room.slug,
          title: room.title,
          description: room.description,
          topicTag: room.topicTag,
          sortOrder: room.sortOrder,
          isActive: true,
        },
      });
    }
  }

  async ensureDefaultConfig(): Promise<void> {
    await prisma.chatLoungeConfig.upsert({
      where: { id: 1 },
      update: {},
      create: {
        id: 1,
        bannedKeywordsJson: [],
      },
    });
  }
}
