// Live draft transcript: ElevenLabs Scribe v2 Realtime over a WebSocket while the recorder captures.
// The server mints a single-use token (POST /api/stt/realtime-token); the key never reaches the browser.
// These words are a draft only: when recording stops, batch Scribe v2 (/api/stt) replaces them with
// the final words + timestamps the rest of the app uses.
import { TARGET_SAMPLE_RATE, resampleLinear } from './wav';
import type { SttLang } from './types';

const REALTIME_URL = 'wss://api.elevenlabs.io/v1/speech-to-text/realtime';

const TO_SCRIBE: Record<string, string> = { ta: 'tam', hi: 'hin', en: 'eng', zh: 'zho' };

export interface RealtimeHandle {
  /** Feed raw mono samples at `sampleRate`. Buffered until the socket opens. */
  push(samples: Float32Array, sampleRate: number): void;
  close(): void;
}

function toBase64Pcm16(f32: Float32Array): string {
  const buf = new ArrayBuffer(f32.length * 2);
  const view = new DataView(buf);
  for (let i = 0; i < f32.length; i++) {
    const s = Math.max(-1, Math.min(1, f32[i]));
    view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  const bytes = new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

/**
 * Open a realtime session. `onText(text)` gets the whole draft so far (committed segments + live partial).
 * Never throws: if the token or socket fails, it silently does nothing and the batch result still lands.
 */
export function openRealtime(lang: SttLang, onText: (text: string) => void): RealtimeHandle {
  let ws: WebSocket | null = null;
  let closed = false;
  const pending: string[] = [];
  let committed = '';

  void (async () => {
    try {
      const res = await fetch('/api/stt/realtime-token', { method: 'POST' });
      if (!res.ok || closed) return;
      const { token } = (await res.json()) as { token?: string };
      if (!token || closed) return;
      const code = lang === 'auto' ? '' : TO_SCRIBE[lang] ?? lang;
      const q = new URLSearchParams({
        model_id: 'scribe_v2_realtime',
        token,
        audio_format: 'pcm_16000',
        commit_strategy: 'vad',
      });
      if (code) q.set('language_code', code);
      const sock = new WebSocket(`${REALTIME_URL}?${q}`);
      ws = sock;
      sock.onopen = () => {
        for (const p of pending.splice(0)) sock.send(p);
      };
      sock.onmessage = (ev) => {
        if (closed) return;
        let m: { message_type?: string; text?: string };
        try {
          m = JSON.parse(String(ev.data));
        } catch {
          return;
        }
        const text = (m.text ?? '').trim();
        if (m.message_type === 'committed_transcript' || m.message_type === 'committed_transcript_with_timestamps') {
          if (text) committed = committed ? `${committed} ${text}` : text;
          onText(committed);
        } else if (m.message_type === 'partial_transcript') {
          onText(text ? (committed ? `${committed} ${text}` : text) : committed);
        }
      };
      sock.onerror = () => undefined;
    } catch {
      /* draft is optional */
    }
  })();

  return {
    push(samples, sampleRate) {
      if (closed) return;
      const pcm = sampleRate === TARGET_SAMPLE_RATE ? samples : resampleLinear(samples, sampleRate, TARGET_SAMPLE_RATE);
      const msg = JSON.stringify({
        message_type: 'input_audio_chunk',
        audio_base_64: toBase64Pcm16(pcm),
        sample_rate: TARGET_SAMPLE_RATE,
        commit: false,
      });
      if (ws && ws.readyState === WebSocket.OPEN) ws.send(msg);
      else if (pending.length < 600) pending.push(msg); // ~2 min of 4096-sample chunks
    },
    close() {
      closed = true;
      try {
        ws?.close();
      } catch {
        /* ignore */
      }
      ws = null;
    },
  };
}
