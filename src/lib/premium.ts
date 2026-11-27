export interface SubscriptionLike {
  is_active?: boolean | null;
  renew_at?: string | null;
}

/**
 * Premium is active when the subscriber row is active AND it either never
 * expires (renew_at null) or expires in the future. Mirrors the server rule
 * documented in docs/PROJECT_CONTEXT.md §5. Tier value is intentionally not
 * checked: webhooks write monthly/yearly/lifetime.
 */
export function isPremiumActive(sub: SubscriptionLike | null | undefined, now: Date = new Date()): boolean {
  if (!sub || sub.is_active !== true) return false;
  if (sub.renew_at == null) return true;
  const t = Date.parse(sub.renew_at);
  return Number.isFinite(t) && t > now.getTime();
}
