/**
 * Claude (Anthropic) behind the same request/response shape the AI features already use (GContent / GPart / GTool),
 * so the assistant, the menu setup and the photo readers switch from Gemini to Claude without changing them.
 */
import Anthropic from '@anthropic-ai/sdk';
import { HttpsError } from './common';
import type { GenOptions, GenResult, GContent, GPart } from './gemini';

export const CLAUDE_MODEL = 'claude-opus-5-5';

type Block = Anthropic.ContentBlockParam;
const IMG = /^image\/(png|jpeg|gif|webp)$/;

export function toBlocks(c: GContent): Block[] {
  if (c.role === 'model' && Array.isArray(c.claude)) return c.claude as Block[];
  const out: Block[] = [];
  for (const p of c.parts) {
    if (p.thought) continue;
    if (p.text) out.push({ type: 'text', text: p.text });
    else if (p.inlineData) {
      const { mimeType, data } = p.inlineData;
      if (mimeType === 'application/pdf') out.push({ type: 'document', source: { type: 'base64', media_type: 'application/pdf', data } });
      else if (IMG.test(mimeType)) out.push({ type: 'image', source: { type: 'base64', media_type: mimeType as 'image/png', data } });
    } else if (p.functionCall) out.push({ type: 'tool_use', id: p.functionCall.id ?? `t_${out.length}`, name: p.functionCall.name, input: p.functionCall.args ?? {} });
    else if (p.functionResponse) {
      const r = p.functionResponse.response ?? {};
      out.push({ type: 'tool_result', tool_use_id: p.functionResponse.id ?? '', content: JSON.stringify(r), ...('error' in r ? { is_error: true } : {}) });
    }
  }
  return out;
}

function friendly(e: unknown): HttpsError {
  if (e instanceof HttpsError) return e;
  if (e instanceof Anthropic.AuthenticationError) return new HttpsError('failed-precondition', 'مفتاح Claude اللي على السيرفر غلط.');
  if (e instanceof Anthropic.PermissionDeniedError) return new HttpsError('failed-precondition', 'مفتاح Claude مش مسموحله يستخدم الخدمة دي.');
  if (e instanceof Anthropic.RateLimitError) return new HttpsError('resource-exhausted', 'الذكاء الاصطناعي عليه ضغط دلوقتي، جرّب بعد دقيقة.');
  if (e instanceof Anthropic.BadRequestError && /credit|balance|billing/i.test(e.message)) return new HttpsError('failed-precondition', 'رصيد حساب Claude خلص — اشحن الرصيد من console.anthropic.com.');
  if (e instanceof Anthropic.BadRequestError) return new HttpsError('invalid-argument', 'الملف أو الطلب ده مش مقبول، جرّب ملف تاني أو اكتب الطلب بطريقة تانية.');
  return new HttpsError('unavailable', 'الذكاء الاصطناعي مش متاح دلوقتي، جرّب تاني بعد شوية.');
}

export async function claudeGenerate(apiKey: string, o: GenOptions): Promise<GenResult> {
  const client = new Anthropic({ apiKey, timeout: o.timeoutMs ?? 240000, maxRetries: 2 });
  const messages: Anthropic.MessageParam[] = [];
  for (const c of o.contents) {
    const content = toBlocks(c);
    if (content.length) messages.push({ role: c.role === 'model' ? 'assistant' : 'user', content });
  }
  // Forcing a tool is not allowed on this model: the prompt asks for it, and we ask once more if it answered in text.
  const system = [o.system, o.forceTool ? `Answer only by calling the tool "${o.forceTool}" exactly once with everything you found. Do not answer in plain text.` : ''].filter(Boolean).join('\n\n');
  const tools: Anthropic.Tool[] | undefined = o.tools?.map((t) => ({ name: t.name, description: t.description, input_schema: t.parametersJsonSchema as Anthropic.Tool.InputSchema }));
  // Thinking is always on for this model, so tiny budgets (like a connection test) get room to answer.
  const max_tokens = Math.max(o.maxOutputTokens ?? 8192, 4096);
  const run = async (msgs: Anthropic.MessageParam[]) => {
    try {
      return await client.messages.stream({ model: CLAUDE_MODEL, max_tokens, ...(system ? { system } : {}), ...(tools?.length ? { tools } : {}), messages: msgs }).finalMessage();
    } catch (e) {
      console.error('Claude error', e instanceof Anthropic.APIError ? `${e.status} ${e.message}` : e);
      throw friendly(e);
    }
  };
  let msg = await run(messages);
  if (o.forceTool && msg.stop_reason !== 'max_tokens' && msg.stop_reason !== 'refusal' && !msg.content.some((b) => b.type === 'tool_use' && b.name === o.forceTool)) {
    msg = await run([...messages, { role: 'assistant', content: msg.content as Block[] }, { role: 'user', content: `Please call the tool "${o.forceTool}" now with the result.` }]);
  }
  const parts: GPart[] = [];
  for (const b of msg.content) {
    if (b.type === 'text') parts.push({ text: b.text });
    else if (b.type === 'tool_use') parts.push({ functionCall: { name: b.name, args: (b.input ?? {}) as Record<string, unknown>, id: b.id } });
  }
  const text = parts.filter((p) => p.text).map((p) => p.text).join('').trim();
  const calls = parts.filter((p) => p.functionCall).map((p) => p.functionCall!);
  // Keep the finish reasons the callers already understand.
  const finishReason = msg.stop_reason === 'max_tokens' ? 'MAX_TOKENS' : msg.stop_reason === 'refusal' ? 'SAFETY' : String(msg.stop_reason ?? '');
  return { content: { role: 'model', parts, claude: msg.content as unknown[] }, text, calls, finishReason, model: msg.model };
}
