import { describe, expect, it, afterEach } from 'vitest';
import { announcementFor, cleanConfigPart, cleanTheme, featureOfPath, featureOn, featuresOff, themeCss, THEME_PRESETS } from '../../shared/platformConfig';
import { PLANS, EXTRA_BRANCH_EGP, applyPlanOverrides, basePlans } from '../../shared/plans';
import { SUPPORT, applySupportOverride } from '../../shared/support';

describe('feature switches', () => {
  it('maps pages to features (longest route wins, core pages have none)', () => {
    expect(featureOfPath('/payroll/print')).toBe('payroll');
    expect(featureOfPath('/pay')).toBe('payroll');
    expect(featureOfPath('/requests/manage')).toBe('requests');
    expect(featureOfPath('/ai')).toBe('ai');
    expect(featureOfPath('/daily')).toBeNull();
    expect(featureOfPath('/')).toBeNull();
    expect(featureOfPath('/payments')).toBeNull(); // a prefix of letters is not a page prefix
  });
  it('restaurant switch beats the platform switch; default is on', () => {
    expect(featureOn('ai', undefined, undefined)).toBe(true);
    expect(featureOn('ai', { ai: false }, undefined)).toBe(false);
    expect(featureOn('ai', { ai: false }, { ai: true })).toBe(true);
    expect(featureOn('ai', { ai: true }, { ai: false })).toBe(false);
    expect(featuresOff({ hiring: false, ai: false }, { ai: true })).toEqual(['hiring', 'restaurantProfile']);
  });
  it('keeps only known features with boolean values', () => {
    expect(cleanConfigPart('features', { ai: false, nope: false, hiring: 'x' })).toEqual({ ai: false });
  });
});

describe('theme', () => {
  it('accepts only #RRGGBB colours and known fonts', () => {
    expect(cleanTheme({ ...THEME_PRESETS[1].theme, primary: 'red' })).toBeNull();
    const t = cleanTheme({ ...THEME_PRESETS[1].theme, headFont: 'comic', radius: 'x' })!;
    expect(t.headFont).toBe('cairo');
    expect(t.radius).toBe('normal');
    expect(() => cleanConfigPart('theme', { primary: '#fff' })).toThrow();
    expect(cleanConfigPart('theme', null)).toBeNull();
  });
  it('paints only the default look and adds the solid header when asked', () => {
    const css = themeCss(THEME_PRESETS[1].theme);
    expect(css).toContain(':not(.ui-play)');
    expect(css).toContain('--teal:#0b4540');
    expect(css).toContain('header.glass-bar{background:#0b4540');
    expect(themeCss(THEME_PRESETS[0].theme)).not.toContain('header.glass-bar{background');
  });
});

describe('announcement', () => {
  const now = Date.UTC(2026, 11, 14);
  it('cleans and targets', () => {
    const a = cleanConfigPart('announcement', { text: '  ميزة جديدة  ', link: 'javascript:alert(1)', audience: 'everyone', rids: ['a', 'a', 'b'] }) as ReturnType<typeof announcementFor>;
    expect(a!.text).toBe('ميزة جديدة');
    expect(a!.link).toBeNull();
    expect(a!.rids).toEqual(['a', 'b']);
    expect(announcementFor(a, 'a', false, now)).not.toBeNull();
    expect(announcementFor(a, 'c', true, now)).toBeNull();
    expect(announcementFor({ ...a!, audience: 'managers', rids: [] }, 'c', false, now)).toBeNull();
    expect(announcementFor({ ...a!, rids: [], untilMs: now - 1 }, 'c', true, now)).toBeNull();
    expect(cleanConfigPart('announcement', { text: '' })).toBeNull();
  });
});

describe('plans, support, texts', () => {
  afterEach(() => { applyPlanOverrides(null); applySupportOverride(null); });
  it('applies and undoes the owner price edits', () => {
    const base = basePlans();
    applyPlanOverrides({ starter: { priceEgp: 2500, featuresAr: ['أ', 'ب'] }, extraBranchEgp: 1500 });
    expect(PLANS.starter.priceEgp).toBe(2500);
    expect(PLANS.starter.featuresAr).toEqual(['أ', 'ب']);
    expect(PLANS.pro.priceEgp).toBe(base.plans.pro.priceEgp);
    expect(EXTRA_BRANCH_EGP).toBe(1500);
    applyPlanOverrides(null);
    expect(PLANS.starter.priceEgp).toBe(base.plans.starter.priceEgp);
    expect(PLANS.starter.featuresAr).toEqual(base.plans.starter.featuresAr);
    expect(EXTRA_BRANCH_EGP).toBe(base.extraBranchEgp);
  });
  it('validates plans, support, policies and landing texts', () => {
    expect(cleanConfigPart('plans', { starter: { priceEgp: -5, nameAr: 'بداية' }, extraBranchEgp: 'x' })).toEqual({ starter: { nameAr: 'بداية' }, pro: {} });
    expect(() => cleanConfigPart('support', { email: 'bad' })).toThrow();
    expect(cleanConfigPart('support', { phone: '0112 018 2765' })).toEqual({ phone: '01120182765' });
    expect(() => cleanConfigPart('policies', [{ title: '', items: [] }])).toThrow();
    expect(cleanConfigPart('policies', [{ title: 'الشروط', items: ['أ', '', 'ب'] }])).toEqual([{ title: 'الشروط', items: ['أ', 'ب'] }]);
    expect(cleanConfigPart('landing', { heroTitle: 'عنوان', cta: '' })).toEqual({ heroTitle: 'عنوان' });
    expect(() => cleanConfigPart('other', {})).toThrow();
  });
  it('support override changes the WhatsApp link too', () => {
    applySupportOverride({ phone: '01000000000' });
    expect(SUPPORT.whatsapp).toBe('https://wa.me/201000000000');
    applySupportOverride(null);
    expect(SUPPORT.phone).toBe('01120182765');
  });
});
