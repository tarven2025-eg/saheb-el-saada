import { describe, it, expect } from 'vitest';
import { staffAnswer } from '../../shared/staffHelper';

const ctx = { firstName: 'محمد' } as Parameters<typeof staffAnswer>[1];
const say = (q: string) => staffAnswer(q, ctx).text;

describe('staff helper small talk', () => {
  it('answers greetings and chatter like a person', () => {
    for (const q of ['بقلك', 'السلام عليكم', 'ازيك عامل ايه', 'صباح الخير', 'شكرا يا معلم', 'تمام', 'انت مين', 'هههههه', 'يا عم', 'سلام', 'اي حاجه']) {
      expect(say(q), q).not.toMatch(/مالقتش/);
    }
    expect(say('السلام عليكم')).toMatch(/وعليكم السلام/);
  });
  it('still answers real menu questions', () => {
    expect(say('اشرحلي منهج LAST')).not.toMatch(/أيوه يا|تمام يا/);
    expect(say('الحلو بكام')).not.toMatch(/تمام يا/);
  });
});
