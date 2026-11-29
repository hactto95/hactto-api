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
  '데이터로 분석하는 스마트한 로또, 지금 검색창에 hactto.com 을 입력하세요!';
export const HACTTO_OUTRO_SUBTITLE =
  '데이터로 분석하는 스마트한 로또 · 지금 검색창에 hactto.com 검색!';
export const HACTTO_OUTRO_FRAMES = 150; // 5 seconds @ 30fps
export const SHORTS_FPS = 30;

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
        minDurationMs: 5000,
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
          const mp3Duration = this.estimateMp3DurationMsFromBase64(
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
      scene.id === 'tue-intro' || scene.visualData?.phase === 'QUESTION';
    const postSpeechHoldMs =
      typeof scene.postSpeechHoldMs === 'number'
        ? scene.postSpeechHoldMs
        : isQuizQuestionScene
          ? 3000
          : 0;

    const minMs =
      scene.type === 'OUTRO'
        ? Math.max(scene.minDurationMs || 5000, 5000)
        : Math.max(scene.minDurationMs || 2500, 2500);

    const speechDurationFrames = Math.ceil(
      (estimatedSpeechMs / 1000) * SHORTS_FPS,
    );
    const holdFrames = Math.round((postSpeechHoldMs / 1000) * SHORTS_FPS);
    const breathingBufferMs = postSpeechHoldMs > 0 ? 150 : 350;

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
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        input: { text },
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
