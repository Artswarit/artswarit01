import { describe, it, expect } from 'vitest';
import { isPremiumActive } from '../premium';

const now = new Date('2026-10-26T00:00:00Z');

describe('isPremiumActive', () => {
  it('active monthly subscription with future renew_at is premium', () => {
    expect(isPremiumActive({ is_active: true, renew_at: '2026-11-26T00:00:00Z' }, now)).toBe(true);
  });
  it('active subscription with null renew_at (lifetime) is premium', () => {
    expect(isPremiumActive({ is_active: true, renew_at: null }, now)).toBe(true);
  });
  it('expired renew_at is not premium even if is_active', () => {
    expect(isPremiumActive({ is_active: true, renew_at: '2026-10-01T00:00:00Z' }, now)).toBe(false);
  });
  it('inactive subscription is not premium', () => {
    expect(isPremiumActive({ is_active: false, renew_at: null }, now)).toBe(false);
  });
  it('missing subscription is not premium', () => {
    expect(isPremiumActive(null, now)).toBe(false);
  });
});
