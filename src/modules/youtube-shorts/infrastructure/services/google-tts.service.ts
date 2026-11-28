import { Injectable, Logger } from '@nestjs/common';

export interface ShortsSceneInput {
  id: string;
  type: 'INTRO' | 'BODY' | 'OUTRO';
  narration: string;
  subtitle: string;
  minDurationMs?: number;
  visualData?: Record<string, any>;
}

export interface SynthesizedSceneManifest extends ShortsSceneInput {
  audioBase64: string;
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
   * - 가드레일 1: 각 씬별 MP3 발화 길이를 개별 산출하여 <Sequence from={startFrame} durationInFrames={durationInFrames}>에 정확히 바인딩 (후반부/아웃트로 싱크 밀림 원천 차단)
   * - 마지막 5초(150 프레임)는 항상 HACTTO 고정 홍보 아웃트로로 보장
   */
  async synthesizeScenes(
    inputScenes: ShortsSceneInput[],
  ): Promise<SynthesizedShortsAudioResult> {
    const apiKey =
      process.env.GOOGLE_TTS_API_KEY || process.env.GEMINI_API_KEY || '';
    const voiceName = process.env.GOOGLE_TTS_VOICE_NAME || 'ko-KR-Neural2-C';

    // 마지막 아웃트로 씬이 없으면 자동 추가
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
      let audioBase64 = '';
      let estimatedDurationMs = this.estimateKoreanSpeechDurationMs(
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
              estimatedDurationMs = mp3Duration;
            }
          }
        } catch (err: any) {
          this.logger.warn(
            `Google Cloud TTS failed for scene ${scene.id}, falling back to duration estimation: ${err?.message || err}`,
          );
        }
      }

      const minMs =
        scene.type === 'OUTRO'
          ? Math.max(scene.minDurationMs || 5000, 5000)
          : Math.max(scene.minDurationMs || 2500, 2500);

      // 씬 전환 시 자연스러운 호흡 여유 (+350ms)
      const finalDurationMs = Math.max(estimatedDurationMs + 350, minMs);
      const durationInFrames =
        scene.type === 'OUTRO'
          ? Math.max(
              HACTTO_OUTRO_FRAMES,
              Math.ceil((finalDurationMs / 1000) * SHORTS_FPS),
            )
          : Math.ceil((finalDurationMs / 1000) * SHORTS_FPS);

      resultScenes.push({
        ...scene,
        audioBase64,
        durationMs: finalDurationMs,
        durationInFrames,
        startFrame: currentFrame,
      });

      currentFrame += durationInFrames;
      totalDurationMs += finalDurationMs;
    }

    return {
      scenes: resultScenes,
      totalFrames: currentFrame,
      totalDurationMs,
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
    // Google Cloud TTS standard MP3 output is 24kHz mono ~32kbps (4,000 bytes/sec)
    const byteBasedMs = Math.round((byteLength / 4000) * 1000);
    const textBasedMs = this.estimateKoreanSpeechDurationMs(fallbackText);
    // 비정상적으로 짧거나 긴 값 방지를 위해 텍스트 기반 추정치와 보정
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
