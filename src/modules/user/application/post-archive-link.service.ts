import {
  BadRequestException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { prisma } from '../../../libs/prisma';
import { PostArchiveLink } from '../../../generated/prisma/client';
import { ArchiveMatchResult, computeMatchResult } from './archive.service';

export const MAX_POST_ARCHIVE_LINKS = 5;

export interface ArchiveLinkInput {
  itemType: 'ALGORITHM' | 'PERSONAL';
  itemId: number;
}

export interface PostArchiveLinkSnapshot {
  itemType: 'ALGORITHM' | 'PERSONAL';
  itemId: number;
  episode: number;
  numbers: string;
  alias: string | null;
  algorithmName: string | null;
  algorithmTier: string | null;
  isPremium: boolean;
}

export interface EnrichedPostArchiveLink {
  id: number;
  itemType: 'ALGORITHM' | 'PERSONAL';
  itemId: number | null;
  episode: number;
  numbers: number[];
  alias: string | null;
  algorithmName: string | null;
  algorithmTier: string | null;
  isPremium: boolean;
  matchResult: ArchiveMatchResult | null;
}

export interface PostArchiveLinkUpdateDiff {
  deleteIds: number[];
  createSnapshots: PostArchiveLinkSnapshot[];
}

export function parsePredictionNumbers(raw: string): number[] {
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.map(Number).filter((n) => Number.isFinite(n));
    }
    if (parsed && typeof parsed === 'object') {
      const orderedKeys = ['1st', '2nd', '3rd', '4th', '5th', '6th'];
      const vals = orderedKeys
        .map((k) => Number((parsed as Record<string, unknown>)[k]))
        .filter((n) => Number.isFinite(n));
      if (vals.length === 6) return vals;
      return Object.values(parsed)
        .map(Number)
        .filter((n) => Number.isFinite(n));
    }
  } catch {
    // fallback for comma-separated format
  }
  return raw
    .split(',')
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isFinite(n));
}

@Injectable()
export class PostArchiveLinkService {
  async resolveNewArchiveSnapshots(
    userId: string,
    inputs: ArchiveLinkInput[],
  ): Promise<PostArchiveLinkSnapshot[]> {
    if (!inputs || inputs.length === 0) {
      return [];
    }

    const deduped: ArchiveLinkInput[] = [];
    const seen = new Set<string>();
    for (const input of inputs) {
      const key = `${input.itemType}:${input.itemId}`;
      if (!seen.has(key)) {
        seen.add(key);
        deduped.push(input);
      }
    }

    if (deduped.length > MAX_POST_ARCHIVE_LINKS) {
      throw new BadRequestException(
        `보관함 번호는 최대 ${MAX_POST_ARCHIVE_LINKS}개까지 첨부할 수 있습니다.`,
      );
    }

    const algoIds = deduped
      .filter((i) => i.itemType === 'ALGORITHM')
      .map((i) => i.itemId);
    const personalIds = deduped
      .filter((i) => i.itemType === 'PERSONAL')
      .map((i) => i.itemId);

    const [predictions, personalPredictions] = await Promise.all([
      algoIds.length > 0
        ? prisma.prediction.findMany({
            where: { userId, id: { in: algoIds } },
            select: {
              id: true,
              episode: true,
              numbers: true,
              alias: true,
              algorithmType: true,
              algorithm: {
                select: {
                  type: true,
                  name: true,
                  tier: true,
                },
              },
            },
          })
        : Promise.resolve(
            [] as {
              id: number;
              episode: number;
              numbers: string;
              alias: string | null;
              algorithmType: string;
              algorithm: {
                type: string;
                name: string | null;
                tier: string;
              } | null;
            }[],
          ),
      personalIds.length > 0
        ? prisma.personalPrediction.findMany({
            where: { userId, id: { in: personalIds } },
            select: {
              id: true,
              episode: true,
              alias: true,
              pp1WnNo: true,
              pp2WnNo: true,
              pp3WnNo: true,
              pp4WnNo: true,
              pp5WnNo: true,
              pp6WnNo: true,
              personalAnalysis: {
                select: { isPremium: true },
              },
            },
          })
        : Promise.resolve(
            [] as {
              id: number;
              episode: number;
              alias: string | null;
              pp1WnNo: number;
              pp2WnNo: number;
              pp3WnNo: number;
              pp4WnNo: number;
              pp5WnNo: number;
              pp6WnNo: number;
              personalAnalysis: { isPremium: boolean } | null;
            }[],
          ),
    ]);

    const algoMap = new Map(predictions.map((p) => [p.id, p] as const));
    const personalMap = new Map(
      personalPredictions.map((pp) => [pp.id, pp] as const),
    );

    const snapshots: PostArchiveLinkSnapshot[] = [];

    for (const item of deduped) {
      if (item.itemType === 'ALGORITHM') {
        const pred = algoMap.get(item.itemId);
        if (!pred) {
          throw new ForbiddenException(
            '본인의 보관함 아이템만 첨부할 수 있습니다.',
          );
        }
        const numbers = parsePredictionNumbers(pred.numbers);
        const isPremium =
          pred.algorithm?.tier === 'PREMIUM' ||
          Boolean(pred.algorithm?.type?.endsWith('_PREMIUM'));

        snapshots.push({
          itemType: 'ALGORITHM',
          itemId: pred.id,
          episode: pred.episode,
          numbers: JSON.stringify(numbers),
          alias: pred.alias ?? null,
          algorithmName:
            pred.algorithm?.name ??
            pred.algorithm?.type ??
            pred.algorithmType ??
            null,
          algorithmTier: pred.algorithm?.tier ?? null,
          isPremium,
        });
      } else {
        const pp = personalMap.get(item.itemId);
        if (!pp) {
          throw new ForbiddenException(
            '본인의 보관함 아이템만 첨부할 수 있습니다.',
          );
        }
        const numbers = [
          pp.pp1WnNo,
          pp.pp2WnNo,
          pp.pp3WnNo,
          pp.pp4WnNo,
          pp.pp5WnNo,
          pp.pp6WnNo,
        ];

        snapshots.push({
          itemType: 'PERSONAL',
          itemId: pp.id,
          episode: pp.episode,
          numbers: JSON.stringify(numbers),
          alias: pp.alias ?? null,
          algorithmName: null,
          algorithmTier: null,
          isPremium: Boolean(pp.personalAnalysis?.isPremium),
        });
      }
    }

    return snapshots;
  }

  async buildUpdateDiff(
    userId: string,
    existingLinks: Pick<PostArchiveLink, 'id' | 'itemType' | 'itemId'>[],
    keepArchiveLinkIds?: number[],
    addArchiveLinks?: ArchiveLinkInput[],
  ): Promise<PostArchiveLinkUpdateDiff> {
    const existingById = new Map(existingLinks.map((l) => [l.id, l]));

    const keptIds =
      keepArchiveLinkIds !== undefined
        ? Array.from(
            new Set(keepArchiveLinkIds.filter((id) => existingById.has(id))),
          )
        : existingLinks.map((l) => l.id);

    const keptIdSet = new Set(keptIds);
    const deleteIds = existingLinks
      .filter((l) => !keptIdSet.has(l.id))
      .map((l) => l.id);

    const keptKeys = new Set<string>();
    for (const id of keptIds) {
      const existing = existingById.get(id);
      if (
        existing &&
        existing.itemId !== null &&
        existing.itemId !== undefined
      ) {
        keptKeys.add(`${existing.itemType}:${existing.itemId}`);
      }
    }

    const filteredAdds: ArchiveLinkInput[] = [];
    const seenAddKeys = new Set<string>();
    for (const item of addArchiveLinks ?? []) {
      const key = `${item.itemType}:${item.itemId}`;
      if (!keptKeys.has(key) && !seenAddKeys.has(key)) {
        seenAddKeys.add(key);
        filteredAdds.push(item);
      }
    }

    if (keptIds.length + filteredAdds.length > MAX_POST_ARCHIVE_LINKS) {
      throw new BadRequestException(
        `보관함 번호는 최대 ${MAX_POST_ARCHIVE_LINKS}개까지 첨부할 수 있습니다.`,
      );
    }

    const createSnapshots =
      filteredAdds.length > 0
        ? await this.resolveNewArchiveSnapshots(userId, filteredAdds)
        : [];

    return {
      deleteIds,
      createSnapshots,
    };
  }

  async enrichWithMatchResults(
    links: PostArchiveLink[],
  ): Promise<EnrichedPostArchiveLink[]> {
    if (!links || links.length === 0) {
      return [];
    }

    const uniqueEpisodes = Array.from(new Set(links.map((l) => l.episode)));
    const winningNumbers = await prisma.winningNumber.findMany({
      where: { episode: { in: uniqueEpisodes } },
      select: {
        episode: true,
        isDrawn: true,
        lt1WnNo: true,
        lt2WnNo: true,
        lt3WnNo: true,
        lt4WnNo: true,
        lt5WnNo: true,
        lt6WnNo: true,
        ltBnsWnNo: true,
      },
    });

    const winningMap = new Map(winningNumbers.map((w) => [w.episode, w]));

    return links.map((link) => {
      const numbers = parsePredictionNumbers(link.numbers);
      const winning = winningMap.get(link.episode) ?? null;

      return {
        id: link.id,
        itemType: link.itemType as 'ALGORITHM' | 'PERSONAL',
        itemId: link.itemId ?? null,
        episode: link.episode,
        numbers,
        alias: link.alias ?? null,
        algorithmName: link.algorithmName ?? null,
        algorithmTier: link.algorithmTier ?? null,
        isPremium: Boolean(link.isPremium),
        matchResult: computeMatchResult(numbers, winning),
      };
    });
  }
}
