import { describe, it, expect } from 'vitest';
import { rateLimited, assertFileMatches, assertRecentLogin, TRUSTED_ORIGINS } from '../../functions/src/common';

const b64 = (bytes: number[] | string) => Buffer.from(typeof bytes === 'string' ? bytes : Uint8Array.from(bytes)).toString('base64');

describe('rate limiter', () => {
  it('allows up to n calls in the window, then blocks', () => {
    const key = `t|${Math.random()}`;
    for (let i = 0; i < 5; i++) expect(rateLimited(key, 5, 60_000)).toBe(false);
    expect(rateLimited(key, 5, 60_000)).toBe(true);
  });
  it('keeps different callers apart', () => {
    const a = `a|${Math.random()}`, b = `b|${Math.random()}`;
    for (let i = 0; i < 3; i++) rateLimited(a, 2, 60_000);
    expect(rateLimited(b, 2, 60_000)).toBe(false);
  });
});

describe('upload type check (magic bytes)', () => {
  it('accepts real files and returns their real type', () => {
    expect(assertFileMatches('image/jpeg', b64([0xff, 0xd8, 0xff, 0xe0, 0, 0x10]))).toBe('image/jpeg');
    expect(assertFileMatches('image/png', b64([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe('image/png');
    expect(assertFileMatches('application/pdf', b64('%PDF-1.7\n'))).toBe('application/pdf');
    expect(assertFileMatches('image/webp', b64('RIFF\x10\x00\x00\x00WEBPVP8 '))).toBe('image/webp');
  });
  it('corrects a wrongly named real image', () => {
    expect(assertFileMatches('image/jpeg', b64([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a]))).toBe('image/png');
  });
  it('rejects a script or HTML pretending to be an image', () => {
    expect(() => assertFileMatches('image/png', b64('<script>alert(1)</script>'))).toThrow(/مش صورة/);
    expect(() => assertFileMatches('application/pdf', b64('MZ\x90\x00'))).toThrow();
    expect(() => assertFileMatches('image/jpeg', '')).toThrow();
  });
});

describe('recent login for critical actions', () => {
  const reqAt = (secAgo: number | null) => ({ auth: { uid: 'u1', token: secAgo === null ? {} : { auth_time: Math.floor(Date.now() / 1000) - secAgo } } }) as never;
  it('passes a fresh sign-in', () => { expect(() => assertRecentLogin(reqAt(60), 60)).not.toThrow(); });
  it('blocks an old session', () => { expect(() => assertRecentLogin(reqAt(2 * 3600), 60)).toThrow(/دخول جديد/); });
  it('blocks a token without auth_time', () => { expect(() => assertRecentLogin(reqAt(null), 60)).toThrow(); });
});

describe('CORS allow-list', () => {
  const ok = (o: string) => TRUSTED_ORIGINS.some((p) => (typeof p === 'string' ? p === o : p.test(o)));
  it('allows IVRA sites and local dev', () => {
    for (const o of ['https://ivra.web.app', 'https://saheb-el-saada.firebaseapp.com', 'http://localhost:5173']) expect(ok(o)).toBe(true);
  });
  it('blocks other sites and look-alikes', () => {
    for (const o of ['https://evil.com', 'https://ivra.web.app.evil.com', 'http://ivra.web.app', 'https://evil-ivra.web.app', 'null']) expect(ok(o)).toBe(false);
  });
});
