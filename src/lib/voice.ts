/**
 * Natural Egyptian voice (ElevenLabs, through our server): read text aloud, and turn the user's speech into text.
 * One clip plays at a time; clips are kept in memory so pressing "play" again is instant.
 */
import { useEffect, useState } from 'react';
import { call } from './firebase';

let statusP: Promise<boolean> | null = null;
export function voiceAvailable(): Promise<boolean> {
  statusP ??= call<{ on: boolean }>('voiceStatus').then((r) => !!r.on).catch(() => { statusP = null; return false; });
  return statusP;
}
export function useVoiceOn() {
  const [on, setOn] = useState(false);
  useEffect(() => { let alive = true; void voiceAvailable().then((v) => alive && setOn(v)); return () => { alive = false; }; }, []);
  return on;
}

const clips = new Map<string, string>();
let audio: HTMLAudioElement | null = null;
let playingKey: string | null = null;
const listeners = new Set<(k: string | null) => void>();
const emit = () => listeners.forEach((f) => f(playingKey));

export function stopSpeaking() {
  if (audio) { audio.pause(); audio.src = ''; }
  audio = null; playingKey = null; emit();
}

/** Speaks the text in the Egyptian voice. Resolves when playback starts (or fails). */
export async function speak(text: string, key = text): Promise<void> {
  const t = text.trim();
  if (!t) return;
  stopSpeaking();
  playingKey = key; emit();
  try {
    let url = clips.get(t);
    if (!url) {
      const r = await call<{ audio: string; mime: string }>('speakText', { text: t });
      url = `data:${r.mime};base64,${r.audio}`;
      if (clips.size > 60) clips.delete(clips.keys().next().value as string);
      clips.set(t, url);
    }
    if (playingKey !== key) return; // stopped or replaced while loading
    const a = new Audio(url);
    audio = a;
    a.onended = () => { if (audio === a) { audio = null; playingKey = null; emit(); } };
    await a.play();
  } catch (e) {
    if (playingKey === key) { playingKey = null; emit(); }
    throw e;
  }
}

export function useSpeaking(key: string) {
  const [k, setK] = useState<string | null>(playingKey);
  useEffect(() => { listeners.add(setK); return () => { listeners.delete(setK); }; }, []);
  return k === key;
}

/** Records from the mic until stop() is called (or 45 s), then returns the recognized text. */
export async function startRecording(): Promise<{ stop: () => Promise<string>; cancel: () => void }> {
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') throw new Error('الموبايل ده مش بيدعم التسجيل من المتصفح.');
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const type = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'].find((m) => MediaRecorder.isTypeSupported?.(m)) ?? '';
  const rec = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
  const parts: Blob[] = [];
  rec.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
  const done = new Promise<Blob>((res) => { rec.onstop = () => { stream.getTracks().forEach((t) => t.stop()); res(new Blob(parts, { type: rec.mimeType || type || 'audio/webm' })); }; });
  rec.start();
  const timer = setTimeout(() => { if (rec.state === 'recording') rec.stop(); }, 45000);
  return {
    cancel: () => { clearTimeout(timer); if (rec.state === 'recording') rec.stop(); },
    stop: async () => {
      clearTimeout(timer);
      if (rec.state === 'recording') rec.stop();
      const blob = await done;
      if (blob.size < 1500) return '';
      const b64 = await new Promise<string>((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(',')[1] ?? ''); fr.onerror = () => rej(fr.error); fr.readAsDataURL(blob); });
      const r = await call<{ text: string }>('transcribeSpeech', { audio: b64, mime: blob.type });
      return r.text;
    },
  };
}
