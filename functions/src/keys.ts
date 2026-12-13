/**
 * Service keys the platform owner enters in his console (Gemini, PayPal). Stored in servioMeta/keys, which no
 * client can read (Firestore rules deny it); the console only ever sees masked values.
 */
import { gdb } from './common';

export interface PlatformKeys {
  geminiKey?: string;
  /** Anthropic (Claude) API key — when set, every AI feature runs on Claude instead of Gemini. */
  claudeKey?: string;
  paypalClientId?: string;
  paypalSecret?: string;
  paypalMode?: 'sandbox' | 'live';
  elevenKey?: string;
  elevenVoiceId?: string;
  elevenModel?: string;
}

let cache: { at: number; v: PlatformKeys } | null = null;

export async function platformKeys(): Promise<PlatformKeys> {
  if (cache && Date.now() - cache.at < 60_000) return cache.v;
  const d = await gdb.collection('servioMeta').doc('keys').get();
  const v = (d.data() ?? {}) as PlatformKeys;
  cache = { at: Date.now(), v };
  return v;
}

export const clearKeysCache = () => { cache = null; };

/** The console-entered key wins; Secret Manager (GEMINI_API_KEY) is the fallback. */
export async function geminiKey(): Promise<string | undefined> {
  return (await platformKeys()).geminiKey || process.env.GEMINI_API_KEY || undefined;
}

/** The console-entered Claude key; ANTHROPIC_API_KEY in the environment is the fallback. */
export async function claudeKey(): Promise<string | undefined> {
  return (await platformKeys()).claudeKey || process.env.ANTHROPIC_API_KEY || undefined;
}

export const mask = (s?: string) => (!s ? '' : s.length <= 8 ? '••••' : `${s.slice(0, 4)}••••${s.slice(-4)}`);
