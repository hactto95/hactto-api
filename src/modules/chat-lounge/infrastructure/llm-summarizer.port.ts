export const LLM_SUMMARIZER_PORT = Symbol('LLM_SUMMARIZER_PORT');

export interface StructuredAiSummaryContent {
  headline: string;
  keyPoints: string[];
  sentimentNote: string;
  disclaimer: string;
}

export interface MentionedNumberSummaryItem {
  number: number;
  uniqueUsers: number;
}

export interface DailySummaryReference {
  roomTitle: string;
  summaryDate: string;
  title: string;
  content: StructuredAiSummaryContent;
}

export interface SummarizeMessageInput {
  content: string;
  createdAt?: string;
  messageType?: string;
}

export interface SummarizeInput {
  scope: 'ROOM_DAILY' | 'GLOBAL_PRE_DRAW';
  round: number;
  summaryDate: string;
  roomSlug?: string;
  roomTitle?: string;
  topicTag?: string;
  roomDescription?: string;
  messages?: SummarizeMessageInput[];
  dailySummaries?: DailySummaryReference[];
  topMentionedNumbers: MentionedNumberSummaryItem[];
  modelOverride?: string;
  thinkingLevel?: string;
  systemPromptOverride?: string | null;
}

export interface SummarizeOutput {
  hasRelevantDiscussion: boolean;
  relevanceReason?: string;
  title: string;
  content: StructuredAiSummaryContent;
  modelName: string;
  promptTokens: number;
  completionTokens: number;
}

export interface ILlmSummarizerPort {
  summarize(input: SummarizeInput): Promise<SummarizeOutput>;
}
