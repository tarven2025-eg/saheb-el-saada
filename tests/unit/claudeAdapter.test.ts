import { describe, it, expect } from 'vitest';
import { toBlocks } from '../../functions/src/claude';

describe('Claude adapter keeps the Gemini-shaped requests intact', () => {
  it('maps text, images, PDFs, tool calls and tool results', () => {
    const u = toBlocks({ role: 'user', parts: [{ text: 'hi' }, { inlineData: { mimeType: 'image/png', data: 'AA' } }, { inlineData: { mimeType: 'application/pdf', data: 'BB' } }, { inlineData: { mimeType: 'text/csv', data: 'x' } }] });
    expect(u.map((b) => b.type)).toEqual(['text', 'image', 'document']);
    const r = toBlocks({ role: 'user', parts: [{ functionResponse: { name: 'x', id: 'tu_1', response: { error: 'bad' } } }] });
    expect(r[0]).toMatchObject({ type: 'tool_result', tool_use_id: 'tu_1', is_error: true });
  });
  it('sends Claude its own reply back unchanged (thinking + tool_use)', () => {
    const raw = [{ type: 'thinking', thinking: '', signature: 's' }, { type: 'tool_use', id: 'tu_1', name: 'x', input: {} }];
    expect(toBlocks({ role: 'model', parts: [{ functionCall: { name: 'x', id: 'tu_1' } }], claude: raw })).toBe(raw);
  });
});
