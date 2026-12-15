/**
 * Voice for people who don't read well: text → natural Egyptian speech, and speech → text (ElevenLabs).
 * The key lives in servioMeta/keys (owner console), never in the client. Repeated texts (questions, menu) are
 * cached so each one is paid for only once.
 */
import { createHash } from 'node:crypto';
import { callable, callerOf, db, gdb, FieldValue, HttpsError, today } from './common';
import { platformKeys } from './keys';

export const DEFAULT_VOICE = 'IWJGYQKaaHjyoPvNiVlx'; // designed Egyptian female voice "Brigenza - مصرية"
export const DEFAULT_TTS_MODEL = 'eleven_multilingual_v2';
const DAILY_LIMIT = 250; // new (uncached) clips per person per day — protects the credits
const MAX_CHARS = 900;

export async function voiceConfig() {
  const k = await platformKeys();
  return { key: k.elevenKey || process.env.ELEVENLABS_API_KEY || '', voice: k.elevenVoiceId || DEFAULT_VOICE, model: k.elevenModel || DEFAULT_TTS_MODEL };
}

/** Text as it should be spoken: no emojis, markdown or arrows. */
export function speakable(text: string) {
  return String(text ?? '')
    .replace(/\p{Extended_Pictographic}|‍|️/gu, '')
    .replace(/[*_#`>|←→↩︎•]/g, ' ')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/\n{2,}/g, '\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim()
    .slice(0, MAX_CHARS);
}

export async function tts(text: string, cfg?: Awaited<ReturnType<typeof voiceConfig>>) {
  const c = cfg ?? (await voiceConfig());
  if (!c.key) throw new HttpsError('failed-precondition', 'الصوت مش متفعل لسه.');
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(c.voice)}?output_format=mp3_44100_64`, {
    method: 'POST',
    headers: { 'xi-api-key': c.key, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
    body: JSON.stringify({ text, model_id: c.model, voice_settings: { stability: 0.45, similarity_boost: 0.8, style: 0.15, use_speaker_boost: true } }),
    signal: AbortSignal.timeout(45000),
  });
  if (!res.ok) {
    const body = (await res.text()).slice(0, 300);
    console.warn('elevenlabs tts', res.status, body);
    if (res.status === 401) throw new HttpsError('failed-precondition', 'مفتاح ElevenLabs غلط أو اتلغى.');
    if (res.status === 402 || /paid_plan_required/.test(body)) throw new HttpsError('failed-precondition', 'حساب ElevenLabs مجاني، والمجاني مينفعش يستخدم أصوات المكتبة. ارفع الاشتراك (Starter) أو حط Voice ID لصوت متصمم على حسابك.');
    if (res.status === 429 || /quota/i.test(body)) throw new HttpsError('resource-exhausted', 'رصيد الصوت خلص. جرب بعدين.');
    throw new HttpsError('unavailable', 'الصوت مش متاح دلوقتي. جرب تاني.');
  }
  return Buffer.from(await res.arrayBuffer());
}

/** Is voice switched on for this platform? (cheap; the client asks once per session) */
export const voiceStatus = callable<void, { on: boolean }>(async (r) => {
  callerOf(r, 'staff');
  return { on: !!(await voiceConfig()).key };
}, { always: true });

export const speakText = callable<{ text: string }, { audio: string; mime: string }>(async (r) => {
  const c = callerOf(r, 'staff');
  const text = speakable(r.data.text);
  if (!text) throw new HttpsError('invalid-argument', 'مفيش كلام يتقري.');
  const cfg = await voiceConfig();
  if (!cfg.key) throw new HttpsError('failed-precondition', 'الصوت مش متفعل لسه.');
  const id = createHash('sha256').update(`${cfg.voice}|${cfg.model}|${text}`).digest('hex').slice(0, 40);
  const cacheRef = gdb.collection('ttsCache').doc(id);
  const hit = await cacheRef.get();
  if (hit.exists) return { audio: hit.get('audio') as string, mime: 'audio/mpeg' };
  // daily limit per person for new clips
  const useRef = db.collection('voiceUsage').doc(`${c.uid}_${today()}`);
  const used = await db.runTransaction(async (tx) => {
    const u = await tx.get(useRef);
    const n = (u.get('n') as number | undefined) ?? 0;
    if (n >= DAILY_LIMIT) return n;
    tx.set(useRef, { uid: c.uid, date: today(), n: n + 1, chars: FieldValue.increment(text.length), updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    return n;
  });
  if (used >= DAILY_LIMIT) throw new HttpsError('resource-exhausted', 'وصلت للحد بتاع النهارده في الصوت. كمّل بكره.');
  const audio = (await tts(text, cfg)).toString('base64');
  if (audio.length < 900_000) await cacheRef.set({ audio, chars: text.length, at: FieldValue.serverTimestamp() }).catch(() => undefined);
  return { audio, mime: 'audio/mpeg' };
}, { timeoutSeconds: 60 });

/** Speech → text (the mic button in the chat). Egyptian Arabic. */
export const transcribeSpeech = callable<{ audio: string; mime?: string }, { text: string }>(async (r) => {
  callerOf(r, 'staff');
  const cfg = await voiceConfig();
  if (!cfg.key) throw new HttpsError('failed-precondition', 'الصوت مش متفعل لسه.');
  const b64 = String(r.data.audio ?? '');
  if (!b64 || b64.length > 4_000_000) throw new HttpsError('invalid-argument', 'التسجيل طويل أوي — قول سؤالك في أقل من دقيقة.');
  const mime = /^audio\/[\w.+-]+$/.test(String(r.data.mime ?? '').split(';')[0]) ? String(r.data.mime).split(';')[0] : 'audio/webm';
  const ext = mime.includes('mp4') || mime.includes('m4a') ? 'm4a' : mime.includes('ogg') ? 'ogg' : mime.includes('wav') ? 'wav' : 'webm';
  const form = new FormData();
  form.append('model_id', 'scribe_v1');
  form.append('language_code', 'ara');
  form.append('tag_audio_events', 'false');
  form.append('file', new Blob([Buffer.from(b64, 'base64')], { type: mime }), `voice.${ext}`);
  const res = await fetch('https://api.elevenlabs.io/v1/speech-to-text', { method: 'POST', headers: { 'xi-api-key': cfg.key }, body: form, signal: AbortSignal.timeout(60000) });
  if (!res.ok) {
    console.warn('elevenlabs stt', res.status, (await res.text()).slice(0, 300));
    throw new HttpsError('unavailable', 'مقدرتش أسمعك كويس. جرب تاني.');
  }
  const j = (await res.json()) as { text?: string };
  return { text: String(j.text ?? '').replace(/\(.*?\)/g, '').trim() };
}, { timeoutSeconds: 90 });
