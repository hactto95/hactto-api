import { BadRequestException, Injectable } from '@nestjs/common';
import { prisma } from '../../../libs/prisma';
import {
  ACHIEVEMENT_MAP,
  AchievementCurrentTier,
  AchievementDefinition,
  AchievementTier,
  CORE_ACHIEVEMENTS,
  encodeEquippedBadge,
  parseEquippedBadge,
  resolveAchievementStage,
} from '../domain/achievement-catalog';

export interface UnlockedAchievementEventDto {
  key: string;
  title: string;
  description: string;
  category: AchievementDefinition['category'];
  tier: AchievementTier;
  target: number;
  ctaPath: string;
  ctaLabel: string;
}

export interface UserAchievementViewDto extends AchievementDefinition {
  progress: number;
  target: number; // Next milestone target (or PLATINUM target if maxed)
  tier: AchievementTier; // Display tier (current tier if unlocked, else BRONZE)
  currentTier: AchievementCurrentTier;
  nextTier: AchievementTier | null;
  nextTarget: number;
  isMaxTier: boolean;
  unlockedAt: string | null;
  isUnlocked: boolean;
  isEquipped: boolean;
}

export interface AchievementsOverviewDto {
  equippedBadgeKey: string | null;
  unlockedCount: number;
  totalCount: number;
  totalStagesUnlocked: number;
  totalStagesCount: number;
  items: UserAchievementViewDto[];
}

const TIER_RANK: Record<AchievementCurrentTier, number> = {
  LOCKED: 0,
  BRONZE: 1,
  SILVER: 2,
  GOLD: 3,
  PLATINUM: 4,
};

@Injectable()
export class AchievementService {
  async getUserAchievements(userId: string): Promise<AchievementsOverviewDto> {
    const [user, rows] = await Promise.all([
      prisma.user.findUnique({
        where: { id: userId },
        select: { equippedBadgeKey: true },
      }),
      prisma.userAchievement.findMany({
        where: { userId },
      }),
    ]);

    const rowMap = new Map(rows.map((r) => [r.achievementKey, r]));
    const equippedParsed = parseEquippedBadge(user?.equippedBadgeKey);

    let totalStagesUnlocked = 0;

    const items: UserAchievementViewDto[] = CORE_ACHIEVEMENTS.map((def) => {
      const row = rowMap.get(def.key);
      const progress = row?.progress ?? 0;
      const stage = resolveAchievementStage(def, progress);
      const isUnlocked = stage.currentTier !== 'LOCKED';
      totalStagesUnlocked += TIER_RANK[stage.currentTier];

      const displayTier: AchievementTier =
        stage.currentTier === 'LOCKED' ? 'BRONZE' : stage.currentTier;

      return {
        ...def,
        progress,
        target: stage.nextTarget,
        tier: displayTier,
        currentTier: stage.currentTier,
        nextTier: stage.nextTier,
        nextTarget: stage.nextTarget,
        isMaxTier: stage.isMaxTier,
        unlockedAt: row?.unlockedAt ? row.unlockedAt.toISOString() : null,
        isUnlocked,
        isEquipped: Boolean(isUnlocked && equippedParsed?.key === def.key),
      };
    });

    const normalizedEquipped = equippedParsed
      ? (() => {
          const item = items.find((i) => i.key === equippedParsed.key);
          return item && item.currentTier !== 'LOCKED'
            ? encodeEquippedBadge(item.key, item.currentTier)
            : null;
        })()
      : null;

    return {
      equippedBadgeKey: normalizedEquipped,
      unlockedCount: items.filter((i) => i.isUnlocked).length,
      totalCount: items.length,
      totalStagesUnlocked,
      totalStagesCount: items.length * 4,
      items,
    };
  }

  async getImminentAchievement(
    userId: string,
  ): Promise<UserAchievementViewDto | null> {
    const overview = await this.getUserAchievements(userId);
    const active = overview.items.filter((i) => !i.isMaxTier);
    if (active.length === 0) return null;

    active.sort((a, b) => {
      const ratioA = a.progress / Math.max(1, a.nextTarget);
      const ratioB = b.progress / Math.max(1, b.nextTarget);
      if (ratioB !== ratioA) return ratioB - ratioA;
      return a.nextTarget - b.nextTarget;
    });

    return active[0];
  }

  async incrementProgress(
    userId: string,
    achievementKey: string,
    delta = 1,
  ): Promise<UnlockedAchievementEventDto | null> {
    const def = ACHIEVEMENT_MAP.get(achievementKey);
    if (!def || delta <= 0) return null;

    const existing = await prisma.userAchievement.findUnique({
      where: { userId_achievementKey: { userId, achievementKey } },
    });

    const prevProgress = existing?.progress ?? 0;
    const prevStage = resolveAchievementStage(def, prevProgress);

    const nextProgress = prevProgress + delta;
    const nextStage = resolveAchievementStage(def, nextProgress);

    const upgraded =
      TIER_RANK[nextStage.currentTier] > TIER_RANK[prevStage.currentTier];
    const unlockedAt =
      nextStage.currentTier !== 'LOCKED'
        ? (existing?.unlockedAt ?? new Date())
        : null;

    await prisma.userAchievement.upsert({
      where: { userId_achievementKey: { userId, achievementKey } },
      create: {
        userId,
        achievementKey,
        progress: nextProgress,
        target: nextStage.nextTarget,
        unlockedAt,
      },
      update: {
        progress: nextProgress,
        target: nextStage.nextTarget,
        unlockedAt,
      },
    });

    if (upgraded && nextStage.currentTier !== 'LOCKED') {
      await this.syncEquippedBadgeOnTierUp(
        userId,
        achievementKey,
        nextStage.currentTier,
      );
      return {
        key: def.key,
        title: def.title,
        description: def.description,
        category: def.category,
        tier: nextStage.currentTier,
        target: def.tiers[nextStage.currentTier],
        ctaPath: def.ctaPath,
        ctaLabel: def.ctaLabel,
      };
    }

    return null;
  }

  async setMaxProgress(
    userId: string,
    achievementKey: string,
    value: number,
  ): Promise<UnlockedAchievementEventDto | null> {
    const def = ACHIEVEMENT_MAP.get(achievementKey);
    if (!def || value <= 0) return null;

    const existing = await prisma.userAchievement.findUnique({
      where: { userId_achievementKey: { userId, achievementKey } },
    });

    const prevProgress = existing?.progress ?? 0;
    if (value <= prevProgress) return null;

    return this.incrementProgress(userId, achievementKey, value - prevProgress);
  }

  async equipBadge(
    userId: string,
    achievementKey: string | null,
  ): Promise<{ equippedBadgeKey: string | null }> {
    if (!achievementKey) {
      await prisma.user.update({
        where: { id: userId },
        data: { equippedBadgeKey: null },
      });
      return { equippedBadgeKey: null };
    }

    const baseKey = achievementKey.split(':')[0];
    const def = ACHIEVEMENT_MAP.get(baseKey);
    if (!def) {
      throw new BadRequestException('존재하지 않는 배지입니다.');
    }

    const row = await prisma.userAchievement.findUnique({
      where: { userId_achievementKey: { userId, achievementKey: baseKey } },
    });

    const stage = resolveAchievementStage(def, row?.progress ?? 0);
    if (stage.currentTier === 'LOCKED') {
      throw new BadRequestException('아직 달성하지 않은 배지입니다.');
    }

    const encoded = encodeEquippedBadge(baseKey, stage.currentTier);
    await prisma.user.update({
      where: { id: userId },
      data: { equippedBadgeKey: encoded },
    });

    return { equippedBadgeKey: encoded };
  }

  private async syncEquippedBadgeOnTierUp(
    userId: string,
    achievementKey: string,
    newTier: AchievementTier,
  ) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { equippedBadgeKey: true },
    });
    if (!user) return;

    const parsed = parseEquippedBadge(user.equippedBadgeKey);
    // Auto-equip if user has no badge equipped yet, OR upgrade tier if already equipped
    if (!parsed || parsed.key === achievementKey) {
      await prisma.user.update({
        where: { id: userId },
        data: {
          equippedBadgeKey: encodeEquippedBadge(achievementKey, newTier),
        },
      });
    }
  }
}
