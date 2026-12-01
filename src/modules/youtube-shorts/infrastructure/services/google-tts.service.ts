import { Injectable, Logger } from '@nestjs/common';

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
}

export const HACTTO_OUTRO_NARRATION =
  '데이터로 분석하는 스마트한 로또, 지금 검색창에 핵또를 입력하세요!';
export const HACTTO_OUTRO_SUBTITLE =
  '데이터로 분석하는 스마트한 로또 · 지금 검색창에 hactto.com 검색!';
export const HACTTO_OUTRO_FRAMES = 105; // 3.5 seconds @ 30fps minimum
export const SCENE_GAP_BUFFER_MS = 500;
export const SHORTS_FPS = 30;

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
  return String(text || '')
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
    .replace(/(?:https?:\/\/)?(?:www\.)?hactto(?:\.com)?/gi, '핵또');
}

@Injectable()
export class GoogleTtsService {
  private readonly logger = new Logger(GoogleTtsService.name);

  /**
   * 씬(Scene) 단위 Google Cloud TTS 음성 합성 및 프레임 타임라인 산출
   * - 가드레일 1: 각 씬별 MP3 발화 길이를 개별 산출하여 <Sequence from={startFrame} durationInFrames={durationInFrames}>에 정확히 바인딩
   * - 가드레일 2: 화요일 퀴즈 인트로(tue-intro / phase === 'QUESTION')는 나레이션 종료 직후 정확히 3,000ms(90프레임 @ 30fps)의 카운트다운 홀드 구간을 추가
   * - 마지막 5초(150 프레임)는 항상 HACTTO 고정 홍보 아웃트로로 보장
   */
  async synthesizeScenes(
    inputScenes: ShortsSceneInput[],
  ): Promise<SynthesizedShortsAudioResult> {
    const apiKey =
      process.env.GOOGLE_TTS_API_KEY || process.env.GEMINI_API_KEY || '';
    const voiceName = process.env.GOOGLE_TTS_VOICE_NAME || 'ko-KR-Neural2-C';

    const normalizedScenes: ShortsSceneInput[] = [...inputScenes];
    const hasOutro = normalizedScenes.some((s) => s.type === 'OUTRO');
    if (!hasOutro) {
      normalizedScenes.push({
        id: 'scene-outro',
        type: 'OUTRO',
        narration: HACTTO_OUTRO_NARRATION,
        subtitle: HACTTO_OUTRO_SUBTITLE,
        minDurationMs: 3500,
      });
    }

    const resultScenes: SynthesizedSceneManifest[] = [];
    let currentFrame = 0;
    let totalDurationMs = 0;

    for (const scene of normalizedScenes) {
      const single = await this.synthesizeSingleScene(
        scene,
        voiceName,
        apiKey,
        currentFrame,
      );
      resultScenes.push(single);
      currentFrame += single.durationInFrames;
      totalDurationMs += single.durationMs;
    }

    return {
      scenes: resultScenes,
      totalFrames: currentFrame,
      totalDurationMs,
    };
  }

  async synthesizeSingleScene(
    scene: ShortsSceneInput,
    voiceName = process.env.GOOGLE_TTS_VOICE_NAME || 'ko-KR-Neural2-C',
    apiKey = process.env.GOOGLE_TTS_API_KEY || process.env.GEMINI_API_KEY || '',
    startFrame = 0,
  ): Promise<SynthesizedSceneManifest> {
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
        ? Math.max(scene.minDurationMs || 3500, 3500)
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
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        input: { text: normalizedText },
        voice: {
          languageCode: 'ko-KR',
          name: voiceName,
        },
        audioConfig: {
          audioEncoding: 'MP3',
          speakingRate: 1.08,
          pitch: 0.0,
        },
      }),
      signal: AbortSignal.timeout(15000),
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
