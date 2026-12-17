import {
  DEFAULT_CHAT_ROOMS,
  DefaultRoomsSeedService,
} from './default-rooms.seed';
import { prisma } from '../../../libs/prisma';

jest.mock('../../../libs/prisma', () => ({
  prisma: {
    chatRoom: {
      upsert: jest.fn(),
    },
    chatLoungeConfig: {
      upsert: jest.fn(),
    },
  },
}));

describe('DefaultRoomsSeedService', () => {
  let service: DefaultRoomsSeedService;

  beforeEach(() => {
    jest.clearAllMocks();
    (prisma.chatRoom.upsert as jest.Mock).mockResolvedValue({});
    (prisma.chatLoungeConfig.upsert as jest.Mock).mockResolvedValue({ id: 1 });
    service = new DefaultRoomsSeedService();
  });

  describe('DEFAULT_CHAT_ROOMS', () => {
    it('defines exactly 5 default chat rooms with expected slugs and sortOrder', () => {
      expect(DEFAULT_CHAT_ROOMS).toHaveLength(5);
      expect(DEFAULT_CHAT_ROOMS.map((room) => room.slug)).toEqual([
        'carryover',
        'hot-cold',
        'pattern-strategy',
        'algorithm-pick',
        'free-lounge',
      ]);
      expect(DEFAULT_CHAT_ROOMS.map((room) => room.sortOrder)).toEqual([
        1, 2, 3, 4, 5,
      ]);
    });

    it('uses Korean terminology 열번호·냉번호 for the hot-cold room', () => {
      const hotColdRoom = DEFAULT_CHAT_ROOMS.find(
        (room) => room.slug === 'hot-cold',
      );

      expect(hotColdRoom).toBeDefined();
      expect(hotColdRoom?.title).toBe('열번호·냉번호 분석방');
      expect(hotColdRoom?.topicTag).toBe('열번호/냉번호');
      expect(hotColdRoom?.description).toContain('열번호');
      expect(hotColdRoom?.description).toContain('냉번호');
    });
  });

  describe('seedDefaultRooms', () => {
    it('idempotently upserts all 5 rooms without overwriting existing admin edits', async () => {
      await service.seedDefaultRooms();

      expect(prisma.chatRoom.upsert).toHaveBeenCalledTimes(5);
      for (const room of DEFAULT_CHAT_ROOMS) {
        expect(prisma.chatRoom.upsert).toHaveBeenCalledWith({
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
    });
  });

  describe('ensureDefaultConfig', () => {
    it('idempotently ensures ChatLoungeConfig row id=1 exists without overwriting admin edits', async () => {
      await service.ensureDefaultConfig();

      expect(prisma.chatLoungeConfig.upsert).toHaveBeenCalledTimes(1);
      expect(prisma.chatLoungeConfig.upsert).toHaveBeenCalledWith({
        where: { id: 1 },
        update: {},
        create: {
          id: 1,
          bannedKeywordsJson: [],
        },
      });
    });
  });

  describe('onModuleInit', () => {
    it('runs both seedDefaultRooms and ensureDefaultConfig on module initialization', async () => {
      const seedSpy = jest.spyOn(service, 'seedDefaultRooms');
      const configSpy = jest.spyOn(service, 'ensureDefaultConfig');

      await service.onModuleInit();

      expect(seedSpy).toHaveBeenCalledTimes(1);
      expect(configSpy).toHaveBeenCalledTimes(1);
    });
  });
});
