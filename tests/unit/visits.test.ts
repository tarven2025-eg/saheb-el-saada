import { describe, it, expect } from 'vitest';
import { deviceOf, TZ_PLACE } from '../../shared/visits';

describe('visitor device and place', () => {
  it('reads phone, tablet and computer', () => {
    expect(deviceOf('Mozilla/5.0 (Linux; Android 14; SM-A546E) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36')).toEqual({ device: 'mobile', os: 'Android', browser: 'Chrome' });
    expect(deviceOf('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1')).toEqual({ device: 'mobile', os: 'iOS', browser: 'Safari' });
    expect(deviceOf('Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Safari/604.1').device).toBe('tablet');
    expect(deviceOf('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36 Edg/120')).toEqual({ device: 'desktop', os: 'Windows', browser: 'Edge' });
    expect(deviceOf('Mozilla/5.0 (Linux; Android 13; SM-A135F) AppleWebKit/537.36 SamsungBrowser/23.0 Chrome/115 Mobile Safari/537.36').browser).toBe('Samsung');
  });
  it('Cairo time zone means Egypt', () => {
    expect(TZ_PLACE['Africa/Cairo']).toEqual(['EG', 'Cairo']);
  });
});

import { hasPro, proFeatureOfPath } from '../../shared/plans';
describe('plan locks', () => {
  it('basic plan locks pro pages; trial, pro, lifetime and Saada are open', () => {
    expect(hasPro({ tier: 'starter', status: 'active' })).toBe(false);
    expect(hasPro({ tier: 'starter', status: 'active' }, true)).toBe(true);
    expect(hasPro({ tier: 'pro', status: 'active' })).toBe(true);
    expect(hasPro({ tier: 'trial', status: 'trial' })).toBe(true);
    expect(hasPro({ tier: 'lifetime', status: 'lifetime' })).toBe(true);
    expect(proFeatureOfPath('/daily-rating')).toBe('shiftRating');
    expect(proFeatureOfPath('/payroll')).toBe(null);
  });
});
