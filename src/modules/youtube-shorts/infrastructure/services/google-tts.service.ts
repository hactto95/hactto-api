import { Injectable, Logger, Optional } from '@nestjs/common';
import {
  DEFAULT_FALLBACK_TTS_VOICE,
  getDefaultTtsVoiceForDayType,
  isChirp3HdVoice,
} from '../../domain/constants/tts-voices.constants';
import { ShortsSettingsService } from './shorts-settings.service';

export interface ShortsSceneInput {
  id: string;
  type: 'INTRO' | 'BODY' | 'OUTRO';
  narration: string;
  subtitle: string;
  minDurationMs?: number;
  postSpeechHoldMs?: number;
  visualData?: Record<string, any>;
}

export interface SynthesizedSceneManifest extends ShortsSceneInput {
  audioBase64: string;
  speechDurationMs: number;
  speechDurationFrames: number;
  durationMs: number;
  durationInFrames: number;
  startFrame: number;
}

export interface SynthesizedShortsAudioResult {
  scenes: SynthesizedSceneManifest[];
  totalFrames: number;
  totalDurationMs: number;
  ttsVoice: string;
}

export interface SynthesizeScenesOptions {
  voiceName?: string;
  dayType?: string;
  includeWeeklyIntro?: boolean;
}

export const HACTTO_WEEKLY_INTRO_ID = 'scene-weekly-intro';
export const HACTTO_WEEKLY_INTRO_DURATION_MS = 2000; // 2.0 seconds @ 30fps
export const HACTTO_WEEKLY_INTRO_FRAMES = 60;
export const HACTTO_WEEKLY_INTRO_SUBTITLE = '핵또 주간 로또 숏츠';

export const HACTTO_OUTRO_NARRATION =
  '구독과 알림 설정으로 매일 로또 분석 받아보세요! 지금 핵또닷컴!';
export const HACTTO_OUTRO_SUBTITLE =
  '구독·알림 설정으로 매일 분석 받기 · 지금 hactto.com 검색!';
export const HACTTO_OUTRO_FRAMES = 60; // 2.0 seconds @ 30fps minimum
export const SCENE_GAP_BUFFER_MS = 500;
export const SHORTS_FPS = 30;

export function isShortsWeeklyIntroEnabled(): boolean {
  return process.env.ENABLE_SHORTS_WEEKLY_INTRO === 'true';
}

const MPEG1_LAYER3_BITRATES = [
  0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 0,
];
const MPEG2_LAYER3_BITRATES = [
  0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160, 0,
];
const MPEG1_SAMPLE_RATES = [44100, 48000, 32000];
const MPEG2_SAMPLE_RATES = [22050, 24000, 16000];
const MPEG25_SAMPLE_RATES = [11025, 12000, 8000];

export function normalizeTtsPronunciation(text: string): string {
  return (
    String(text || '')
      // 괄호 안 영문/부연 표기(예: 로또(lotto), 비너스(Venus), 핵또(Hactto))는 TTS 발화에서 제외
      .replace(/\([^()]*\)/g, '')
      .replace(/（[^（）]*）/g, '')
      // 동아시아 책·작품·인용 문장부호(『』「」《》〈〉【】〔〕)는 기호만 제거하고 내부 텍스트는 그대로 발음
      .replace(/[『』「」《》〈〉【】〔〕]/g, '')
      // "로또 6/45" 또는 "6/45"는 분수("45분의 6")나 "육사오" 대신 자연스럽게 "로또"로 발음
      .replace(/로또\s*6\s*\/\s*45(?=[^\d]|$)/g, '로또')
      .replace(/(^|[^\d])6\s*\/\s*45\s*로또/g, '$1로또')
      .replace(/(^|[^\d])6\s*\/\s*45(?=[^\d]|$)/g, '$1로또')
      // "TOP 3" / "탑 3" 등이 "탑 삼"으로 읽히지 않도록 한국어 자연 발음("탑 쓰리" 등)으로 치환
      .replace(/\btop\s*3(?=[^\d]|$)/gi, '탑 쓰리')
      .replace(/(^|[^\w가-힣])탑\s*3(?=[^\d]|$)/g, '$1탑 쓰리')
      .replace(/\btop\s*2(?=[^\d]|$)/gi, '탑 투')
      .replace(/(^|[^\w가-힣])탑\s*2(?=[^\d]|$)/g, '$1탑 투')
      .replace(/\btop\s*5(?=[^\d]|$)/gi, '탑 파이브')
      .replace(/(^|[^\w가-힣])탑\s*5(?=[^\d]|$)/g, '$1탑 파이브')
      .replace(/\btop\s*10(?=[^\d]|$)/gi, '탑 텐')
      .replace(/(^|[^\w가-힣])탑\s*10(?=[^\d]|$)/g, '$1탑 텐')
      .replace(
        /(?:https?:\/\/)?(?:www\.)?hactto(?:\.com)?\s*을(?=\s|[.,!?~]|$)/gi,
        '핵또를',
      )
      .replace(
        /(?:https?:\/\/)?(?:www\.)?hactto(?:\.com)?\s*은(?=\s|[.,!?~]|$)/gi,
        '핵또는',
      )
      .replace(
        /(?:https?:\/\/)?(?:www\.)?hactto(?:\.com)?\s*이(?=\s|[.,!?~]|$)/gi,
        '핵또가',
      )
      .replace(/(?:https?:\/\/)?(?:www\.)?hactto(?:\.com)?/gi, '핵또')
      .replace(/\s+([.,!?~])/g, '$1')
      .replace(/\s{2,}/g, ' ')
      .trim()
  );
}

@Injectable()
export class GoogleTtsService {
  private readonly logger = new Logger(GoogleTtsService.name);

  constructor(
    @Optional()
    private readonly shortsSettingsService?: ShortsSettingsService,
  ) {}

  /**
   * 씬(Scene) 단위 Google Cloud TTS 음성 합성 및 프레임 타임라인 산출
   * - 가드레일 1: 각 씬별 MP3 발화 길이를 개별 산출하여 <Sequence from={startFrame} durationInFrames={durationInFrames}>에 정확히 바인딩
   * - 가드레일 2: 화요일 퀴즈 인트로(tue-intro / phase === 'QUESTION')는 나레이션 종료 직후 정확히 3,000ms(90프레임 @ 30fps)의 카운트다운 홀드 구간을 추가
   * - 마지막 2초(60 프레임)는 항상 HACTTO 고정 홍보 아웃트로로 보장
   */
  async synthesizeScenes(
    inputScenes: ShortsSceneInput[],
    options?: SynthesizeScenesOptions,
  ): Promise<SynthesizedShortsAudioResult> {
    const apiKey =
      process.env.GOOGLE_TTS_API_KEY || process.env.GEMINI_API_KEY || '';
    const requestedVoice =
      options?.voiceName?.trim() ||
      getDefaultTtsVoiceForDayType(options?.dayType);

    const normalizedScenes: ShortsSceneInput[] = [...inputScenes];
    const hasWeeklyIntro = normalizedScenes.some(
      (s) =>
        s.id === HACTTO_WEEKLY_INTRO_ID ||
        s.visualData?.phase === 'WEEKLY_INTRO',
    );
    let shouldIncludeWeeklyIntro: boolean;
    if (options?.includeWeeklyIntro !== undefined) {
      shouldIncludeWeeklyIntro = options.includeWeeklyIntro;
    } else if (this.shortsSettingsService) {
      const settings = await this.shortsSettingsService.getSettings();
      shouldIncludeWeeklyIntro = settings.weeklyIntroEnabled;
    } else {
      shouldIncludeWeeklyIntro = isShortsWeeklyIntroEnabled();
    }
    if (shouldIncludeWeeklyIntro && !hasWeeklyIntro) {
      normalizedScenes.unshift({
        id: HACTTO_WEEKLY_INTRO_ID,
        type: 'INTRO',
        narration: '',
        subtitle: HACTTO_WEEKLY_INTRO_SUBTITLE,
        minDurationMs: HACTTO_WEEKLY_INTRO_DURATION_MS,
        postSpeechHoldMs: 0,
        visualData: { phase: 'WEEKLY_INTRO' },
      });
    }

    const hasOutro = normalizedScenes.some((s) => s.type === 'OUTRO');
    if (!hasOutro) {
      normalizedScenes.push({
        id: 'scene-outro',
        type: 'OUTRO',
        narration: HACTTO_OUTRO_NARRATION,
        subtitle: HACTTO_OUTRO_SUBTITLE,
        minDurationMs: 2000,
        visualData: {
          phase: 'OUTRO',
          domain: 'hactto.com',
          showSubscribeCta: true,
        },
      });
    }

    // 가드레일: Chirp 3 HD 호출이 씬 중 하나라도 실패하면 Job 전체를 Neural2-C로 일괄 재합성(키메라 보이스 원천 차단)
    if (
      apiKey &&
      isChirp3HdVoice(requestedVoice) &&
      requestedVoice !== DEFAULT_FALLBACK_TTS_VOICE
    ) {
      try {
        return await this.synthesizeAllWithVoice(
          normalizedScenes,
          requestedVoice,
          apiKey,
          true,
        );
      } catch (err: any) {
        this.logger.warn(
          `Chirp 3 HD (${requestedVoice}) failed during job synthesis; falling back entire job to ${DEFAULT_FALLBACK_TTS_VOICE}: ${err?.message || err}`,
        );
        return await this.synthesizeAllWithVoice(
          normalizedScenes,
          DEFAULT_FALLBACK_TTS_VOICE,
          apiKey,
          false,
        );
      }
    }

    return await this.synthesizeAllWithVoice(
      normalizedScenes,
      requestedVoice,
      apiKey,
      false,
    );
  }

  private async synthesizeAllWithVoice(
    normalizedScenes: ShortsSceneInput[],
    voiceName: string,
    apiKey: string,
    throwOnTtsError: boolean,
  ): Promise<SynthesizedShortsAudioResult> {
    const resultScenes: SynthesizedSceneManifest[] = [];
    let currentFrame = 0;
    let totalDurationMs = 0;

    for (const scene of normalizedScenes) {
      const single = await this.synthesizeSingleScene(
        scene,
        voiceName,
        apiKey,
        currentFrame,
        throwOnTtsError,
      );
      resultScenes.push(single);
      currentFrame += single.durationInFrames;
      totalDurationMs += single.durationMs;
    }

    return {
      scenes: resultScenes,
      totalFrames: currentFrame,
      totalDurationMs,
      ttsVoice: voiceName,
    };
  }

  async synthesizeSingleScene(
    scene: ShortsSceneInput,
    voiceName = process.env.GOOGLE_TTS_VOICE_NAME || DEFAULT_FALLBACK_TTS_VOICE,
    apiKey = process.env.GOOGLE_TTS_API_KEY || process.env.GEMINI_API_KEY || '',
    startFrame = 0,
    throwOnTtsError = false,
  ): Promise<SynthesizedSceneManifest> {
    // 무음 비주얼 전용 씬(예: 1.2초 주간 스케줄 인트로)은 TTS 호출 없이 정확한 프레임 길이만 산출
    if (!(scene.narration || '').trim()) {
      const silentMs = Math.max(
        scene.minDurationMs ?? HACTTO_WEEKLY_INTRO_DURATION_MS,
        300,
      );
      const durationInFrames = Math.ceil((silentMs / 1000) * SHORTS_FPS);
      return {
        ...scene,
        postSpeechHoldMs: 0,
        audioBase64: '',
        speechDurationMs: 0,
        speechDurationFrames: 0,
        durationMs: Math.round((durationInFrames / SHORTS_FPS) * 1000),
        durationInFrames,
        startFrame,
      };
    }

    let audioBase64 = '';
    let estimatedSpeechMs = this.estimateKoreanSpeechDurationMs(
      scene.narration,
    );

    if (apiKey) {
      try {
        const synthesized = await this.callGoogleCloudTts(
          scene.narration,
          voiceName,
          apiKey,
        );
        if (synthesized.audioContent) {
          audioBase64 = synthesized.audioContent;
          const parsedMp3Duration = this.parseMp3DurationMs(
            Buffer.from(audioBase64, 'base64'),
          );
          const mp3Duration =
            parsedMp3Duration > 0
              ? parsedMp3Duration
              : this.estimateMp3DurationMsFromBase64(
                  audioBase64,
                  scene.narration,
                );
          if (mp3Duration > 0) {
            estimatedSpeechMs = mp3Duration;
          }
        }
      } catch (err: any) {
        if (throwOnTtsError) {
          throw err;
        }
        this.logger.warn(
          `Google Cloud TTS failed for scene ${scene.id}, falling back to duration estimation: ${err?.message || err}`,
        );
      }
    }

    const isQuizQuestionScene =
      scene.id === 'tue-intro' ||
      scene.id === 'trivia-intro' ||
      scene.visualData?.phase === 'QUESTION';
    const postSpeechHoldMs =
      typeof scene.postSpeechHoldMs === 'number'
        ? scene.postSpeechHoldMs
        : isQuizQuestionScene
          ? 3000
          : 0;

    const minMs =
      scene.type === 'OUTRO'
        ? Math.max(scene.minDurationMs || 2000, 2000)
        : Math.max(scene.minDurationMs || 1500, 1500);

    const speechDurationFrames = Math.ceil(
      (estimatedSpeechMs / 1000) * SHORTS_FPS,
    );
    const holdFrames = Math.round((postSpeechHoldMs / 1000) * SHORTS_FPS);
    const breathingBufferMs = SCENE_GAP_BUFFER_MS;

    const finalDurationMs = Math.max(
      estimatedSpeechMs + breathingBufferMs + postSpeechHoldMs,
      minMs + postSpeechHoldMs,
    );

    const durationInFrames =
      scene.type === 'OUTRO'
        ? Math.max(
            HACTTO_OUTRO_FRAMES,
            Math.ceil((finalDurationMs / 1000) * SHORTS_FPS),
          )
        : Math.max(
            speechDurationFrames + holdFrames,
            Math.ceil((finalDurationMs / 1000) * SHORTS_FPS),
          );

    return {
      ...scene,
      postSpeechHoldMs,
      audioBase64,
      speechDurationMs: estimatedSpeechMs,
      speechDurationFrames,
      durationMs: Math.round((durationInFrames / SHORTS_FPS) * 1000),
      durationInFrames,
      startFrame,
    };
  }

  private async callGoogleCloudTts(
    text: string,
    voiceName: string,
    apiKey: string,
  ): Promise<{ audioContent?: string }> {
    const url = `https://texttospeech.googleapis.com/v1/text:synthesize?key=${apiKey}`;
    const normalizedText = normalizeTtsPronunciation(text);
    const audioConfig: Record<string, any> = {
      audioEncoding: 'MP3',
      speakingRate: 1.08,
    };
    if (!isChirp3HdVoice(voiceName)) {
      audioConfig.pitch = 0.0;
    }

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        input: { text: normalizedText },
        voice: {
          languageCode: 'ko-KR',
          name: voiceName,
        },
        audioConfig,
      }),
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      const errBody = await response.text();
      throw new Error(`TTS HTTP ${response.status}: ${errBody}`);
    }

    return (await response.json()) as { audioContent?: string };
  }

  /**
   * MPEG-1 / MPEG-2 / MPEG-2.5 Layer III 프레임 헤더를 순회하여 MP3 실제 재생 시간(ms)을 정밀 산출
   */
  parseMp3DurationMs(buffer: Buffer): number {
    if (!buffer || buffer.length < 4) {
      return 0;
    }

    let offset = 0;
    // Skip ID3v2 header if present
    if (
      buffer.length >= 10 &&
      buffer[0] === 0x49 &&
      buffer[1] === 0x44 &&
      buffer[2] === 0x33
    ) {
      const flags = buffer[5];
      const tagSize =
        ((buffer[6] & 0x7f) << 21) |
        ((buffer[7] & 0x7f) << 14) |
        ((buffer[8] & 0x7f) << 7) |
        (buffer[9] & 0x7f);
      const footerSize = (flags & 0x10) !== 0 ? 10 : 0;
      offset = 10 + tagSize + footerSize;
    }

    let totalDurationMs = 0;
    let validFrames = 0;

    while (offset + 4 <= buffer.length) {
      // Frame sync: 11 set bits (0xFF followed by 0xE0 mask)
      if (buffer[offset] !== 0xff || (buffer[offset + 1] & 0xe0) !== 0xe0) {
        offset += 1;
        continue;
      }

      const versionBits = (buffer[offset + 1] >> 3) & 0x03;
      const layerBits = (buffer[offset + 1] >> 1) & 0x03;
      const bitrateIdx = (buffer[offset + 2] >> 4) & 0x0f;
      const sampleRateIdx = (buffer[offset + 2] >> 2) & 0x03;
      const padding = (buffer[offset + 2] >> 1) & 0x01;

      // Require MPEG-1 (3), MPEG-2 (2), or MPEG-2.5 (0) and Layer III (1)
      if (
        versionBits === 1 ||
        layerBits !== 1 ||
        bitrateIdx === 0 ||
        bitrateIdx === 15 ||
        sampleRateIdx === 3
      ) {
        offset += 1;
        continue;
      }

      const isMpeg1 = versionBits === 3;
      const samplesPerFrame = isMpeg1 ? 1152 : 576;
      const bitrateKbps = isMpeg1
        ? MPEG1_LAYER3_BITRATES[bitrateIdx]
        : MPEG2_LAYER3_BITRATES[bitrateIdx];
      const sampleRate = isMpeg1
        ? MPEG1_SAMPLE_RATES[sampleRateIdx]
        : versionBits === 2
          ? MPEG2_SAMPLE_RATES[sampleRateIdx]
          : MPEG25_SAMPLE_RATES[sampleRateIdx];

      if (!bitrateKbps || !sampleRate) {
        offset += 1;
        continue;
      }

      const frameSize =
        Math.floor(
          ((samplesPerFrame / 8) * (bitrateKbps * 1000)) / sampleRate,
        ) + padding;

      if (frameSize < 4) {
        offset += 1;
        continue;
      }

      if (offset + frameSize > buffer.length) {
        if (validFrames === 0) {
          offset += 1;
          continue;
        }
        break;
      }

      totalDurationMs += (samplesPerFrame / sampleRate) * 1000;
      validFrames += 1;
      offset += frameSize;
    }

    return validFrames > 0 ? Math.round(totalDurationMs) : 0;
  }

  /**
   * Google Cloud TTS MP3(기본 32kbps~64kbps mono 24kHz) 버퍼 크기와 글자 수 기반 발화 시간(ms) 정밀 산출
   */
  estimateMp3DurationMsFromBase64(base64: string, fallbackText = ''): number {
    if (!base64) {
      return this.estimateKoreanSpeechDurationMs(fallbackText);
    }
    const byteLength = Buffer.from(base64, 'base64').length;
    const byteBasedMs = Math.round((byteLength / 4000) * 1000);
    const textBasedMs = this.estimateKoreanSpeechDurationMs(fallbackText);
    return Math.max(
      Math.min(byteBasedMs, textBasedMs * 1.6),
      Math.round(textBasedMs * 0.75),
    );
  }

  /**
   * 한국어 평균 발화 속도(1.08배속 기준 초당 약 5.2음절) 기반 발화 시간(ms) 추정
   */
  estimateKoreanSpeechDurationMs(text: string): number {
    const cleaned = (text || '').replace(/\s+/g, '');
    const charCount = Math.max(cleaned.length, 1);
    return Math.max(Math.round((charCount / 5.2) * 1000), 1800);
  }
}
