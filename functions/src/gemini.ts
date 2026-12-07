/**
 * Minimal Google Gemini client (REST, no extra dependency). The key lives in Secret Manager as GEMINI_API_KEY.
 */
import { HttpsError } from './common';
import { geminiKey } from './keys';

export const GEMINI_SECRET = 'GEMINI_API_KEY';
/** Always points at Google's current Flash model (fast, has a free tier). */
export const GEMINI_MODEL = 'gemini-flash-latest';

export type GPart = { text?: string; inlineData?: { mimeType: string; data: string }; functionCall?: { name: string; args?: Record<string, unknown>; id?: string }; functionResponse?: { name: string; response: Record<string, unknown>; id?: string }; thoughtSignature?: string; thought?: boolean };
export type GContent = { role: 'user' | 'model'; parts: GPart[] };
export type GTool = { name: string; description: string; parametersJsonSchema: Record<string, unknown> };

export interface GenOptions {
  system?: string;
  contents: GContent[];
  tools?: GTool[];
  /** Force a call to exactly this tool. */
  forceTool?: string;
  maxOutputTokens?: number;
  timeoutMs?: number;
}

export async function geminiGenerate(o: GenOptions): Promise<{ content: GContent; text: string; calls: NonNullable<GPart['functionCall']>[]; finishReason: string; model: string }> {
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
  let res: Response;
  try {
    res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`, {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify(body),
      signal: AbortSignal.timeout(o.timeoutMs ?? 240000),
    });
  } catch (e) {
    console.error('Gemini network', e);
    throw new HttpsError('unavailable', 'الذكاء الاصطناعي مش متاح دلوقتي، جرّب تاني بعد شوية.');
  }
  const json = (await res.json().catch(() => ({}))) as any;
  if (!res.ok) {
    console.error('Gemini error', res.status, json?.error?.message);
    if (res.status === 429) throw new HttpsError('resource-exhausted', 'وصلنا لحد الاستخدام المجاني للذكاء الاصطناعي دلوقتي، جرّب بعد دقيقة.');
    if (res.status === 400 && /API key/i.test(json?.error?.message ?? '')) throw new HttpsError('failed-precondition', 'مفتاح Gemini اللي على السيرفر غلط.');
    if (res.status === 403) throw new HttpsError('failed-precondition', 'مفتاح Gemini مش مسموحله يستخدم الخدمة دي.');
    throw new HttpsError('unavailable', 'الذكاء الاصطناعي مش متاح دلوقتي، جرّب تاني بعد شوية.');
  }
  const cand = json.candidates?.[0];
  const content: GContent = { role: 'model', parts: (cand?.content?.parts ?? []) as GPart[] };
  const text = content.parts.filter((p) => p.text && !p.thought).map((p) => p.text).join('').trim();
  const calls = content.parts.filter((p) => p.functionCall).map((p) => p.functionCall!);
  return { content, text, calls, finishReason: String(cand?.finishReason ?? json.promptFeedback?.blockReason ?? ''), model: String(json.modelVersion ?? GEMINI_MODEL) };
}
