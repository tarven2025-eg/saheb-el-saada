/**
 * Minimal Google Gemini client (REST, no extra dependency). The key lives in Secret Manager as GEMINI_API_KEY.
 */
import { HttpsError } from './common';
import { geminiKey, claudeKey } from './keys';
import { claudeGenerate } from './claude';

export const GEMINI_SECRET = 'GEMINI_API_KEY';
/** Always points at Google's current Flash model (fast, has a free tier). */
export const GEMINI_MODEL = 'gemini-flash-latest';
const GEMINI_FALLBACKS = [GEMINI_MODEL, 'gemini-flash-lite-latest', 'gemini-3.7-flash', 'gemini-3.5-flash-lite'];
/** A model that just answered "busy" (503 / 429 / timeout) is tried last for the next two minutes. */
const busyUntil = new Map<string, number>();
const modelOrder = () => {
  const now = Date.now();
  return [...GEMINI_FALLBACKS].sort((a, b) => Number((busyUntil.get(a) ?? 0) > now) - Number((busyUntil.get(b) ?? 0) > now));
};
const markBusy = (m: string) => busyUntil.set(m, Date.now() + 120_000);

export type GPart = { text?: string; inlineData?: { mimeType: string; data: string }; functionCall?: { name: string; args?: Record<string, unknown>; id?: string }; functionResponse?: { name: string; response: Record<string, unknown>; id?: string }; thoughtSignature?: string; thought?: boolean };
/** `claude` keeps Claude's own reply blocks (thinking included) so a tool loop can send them back unchanged. */
export type GContent = { role: 'user' | 'model'; parts: GPart[]; claude?: unknown[] };
export type GTool = { name: string; description: string; parametersJsonSchema: Record<string, unknown> };

export interface GenOptions {
  system?: string;
  contents: GContent[];
  tools?: GTool[];
  /** Force a call to exactly this tool. */
  forceTool?: string;
  maxOutputTokens?: number;
  timeoutMs?: number;
  /** Longest wait for one model before trying the next (chat: short; long file readings keep the default). */
  perTryMs?: number;
  /** Skip Claude even when its key is saved (the console's Gemini test). */
  onlyGemini?: boolean;
}

export type GenResult = { content: GContent; text: string; calls: NonNullable<GPart['functionCall']>[]; finishReason: string; model: string };

/** Runs on Claude when the platform owner saved a Claude key, otherwise on Gemini. */
export async function geminiGenerate(o: GenOptions): Promise<GenResult> {
  const ck = o.onlyGemini ? undefined : await claudeKey();
  if (ck) return claudeGenerate(ck, o);
  const key = await geminiKey();
  if (!key) throw new HttpsError('failed-precondition', 'الذكاء الاصطناعي لسه متفعلش: صاحب المنصة لازم يحط مفتاح Gemini.');
  const body: Record<string, unknown> = {
    contents: o.contents,
    generationConfig: { maxOutputTokens: o.maxOutputTokens ?? 8192 },
  };
  if (o.system) body.systemInstruction = { parts: [{ text: o.system }] };
  if (o.tools?.length) {
    body.tools = [{ functionDeclarations: o.tools }];
    if (o.forceTool) body.toolConfig = { functionCallingConfig: { mode: 'ANY', allowedFunctionNames: [o.forceTool] } };
  }
  // Google's busy models answer 503/timeouts often; fall through a chain of models before giving up.
  const deadline = Date.now() + (o.timeoutMs ?? 240000);
  let json: any = null; let lastErr: HttpsError | null = null;
  const order = modelOrder();
  for (let i = 0; i < order.length * 2 && !json; i++) {
    const model = order[i % order.length];
    const left = deadline - Date.now();
    if (left < 3000) break;
    // A busy model often hangs instead of failing: the chat gives each try a short window and moves on.
    const per = Math.min(left, o.perTryMs ?? Math.max(15000, Math.floor((o.timeoutMs ?? 240000) / 2)));
    let res: Response;
    try {
      res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify(body),
        signal: AbortSignal.timeout(per),
      });
    } catch (e) {
      console.error('Gemini network', model, e);
      markBusy(model);
      lastErr = new HttpsError('unavailable', 'الذكاء الاصطناعي مش متاح دلوقتي، جرّب تاني بعد شوية.');
      continue;
    }
    const j = (await res.json().catch(() => ({}))) as any;
    if (res.ok) { json = j; break; }
    console.error('Gemini error', model, res.status, j?.error?.message);
    if (res.status === 429 || res.status >= 500) markBusy(model);
    if (res.status === 400 && /API key/i.test(j?.error?.message ?? '')) throw new HttpsError('failed-precondition', 'مفتاح Gemini اللي على السيرفر غلط.');
    if (res.status === 401 || res.status === 403) throw new HttpsError('failed-precondition', 'مفتاح Gemini مش مسموحله يستخدم الخدمة دي.');
    if (res.status === 429) lastErr = new HttpsError('resource-exhausted', 'وصلنا لحد الاستخدام المجاني للذكاء الاصطناعي دلوقتي، جرّب بعد دقيقة.');
    else if (res.status === 404 || res.status >= 500) lastErr = new HttpsError('unavailable', 'الذكاء الاصطناعي مش متاح دلوقتي، جرّب تاني بعد شوية.');
    else throw new HttpsError('unavailable', 'الذكاء الاصطناعي مش متاح دلوقتي، جرّب تاني بعد شوية.');
    await new Promise((r) => setTimeout(r, 400));
  }
  if (!json) throw lastErr ?? new HttpsError('unavailable', 'الذكاء الاصطناعي مش متاح دلوقتي، جرّب تاني بعد شوية.');
  const cand = json.candidates?.[0];
  const content: GContent = { role: 'model', parts: (cand?.content?.parts ?? []) as GPart[] };
  const text = content.parts.filter((p) => p.text && !p.thought).map((p) => p.text).join('').trim();
  const calls = content.parts.filter((p) => p.functionCall).map((p) => p.functionCall!);
  return { content, text, calls, finishReason: String(cand?.finishReason ?? json.promptFeedback?.blockReason ?? ''), model: String(json.modelVersion ?? GEMINI_MODEL) };
}
