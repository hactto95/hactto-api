import { Injectable } from '@nestjs/common';

export interface AggregatableChatMessage {
  userId: string | null;
  content: string;
  messageType: string;
  metadata?: unknown;
}

export interface MentionedNumberCount {
  number: number;
  uniqueUsers: number;
}

const HASHTAG_NUMBER_REGEX = /(?<!\w)#([1-9]|[1-3][0-9]|4[0-5])\b/g;

@Injectable()
export class NumberMentionAggregatorService {
  aggregateTopNumbers(
    messages: AggregatableChatMessage[],
    topN = 5,
  ): MentionedNumberCount[] {
    if (topN <= 0 || messages.length === 0) {
      return [];
    }

    const votersByNumber = new Map<number, Set<string>>();

    const addVote = (num: number, userId: string): void => {
      if (!Number.isInteger(num) || num < 1 || num > 45) {
        return;
      }
      let voters = votersByNumber.get(num);
      if (!voters) {
        voters = new Set<string>();
        votersByNumber.set(num, voters);
      }
      voters.add(userId);
    };

    for (const msg of messages) {
      if (!msg.userId) {
        continue;
      }

      if (typeof msg.content === 'string' && msg.content.length > 0) {
        HASHTAG_NUMBER_REGEX.lastIndex = 0;
        let match: RegExpExecArray | null;
        while ((match = HASHTAG_NUMBER_REGEX.exec(msg.content)) !== null) {
          const parsed = Number.parseInt(match[1], 10);
          addVote(parsed, msg.userId);
        }
      }

      if (msg.messageType === 'LOTTO_SHARE') {
        const numbers = this.extractLottoShareNumbers(msg.metadata);
        for (const num of numbers) {
          addVote(num, msg.userId);
        }
      }
    }

    return Array.from(votersByNumber.entries())
      .map(([number, voters]) => ({
        number,
        uniqueUsers: voters.size,
      }))
      .sort((a, b) => {
        if (b.uniqueUsers !== a.uniqueUsers) {
          return b.uniqueUsers - a.uniqueUsers;
        }
        return a.number - b.number;
      })
      .slice(0, topN);
  }

  private extractLottoShareNumbers(metadata: unknown): number[] {
    if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) {
      return [];
    }

    const rawNumbers = (metadata as Record<string, unknown>).numbers;
    if (!Array.isArray(rawNumbers)) {
      return [];
    }

    return rawNumbers.filter(
      (item): item is number =>
        typeof item === 'number' &&
        Number.isInteger(item) &&
        item >= 1 &&
        item <= 45,
    );
  }
}
