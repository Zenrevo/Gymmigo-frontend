import { afterEach, describe, expect, it, vi } from 'vitest';
import { isFinal, openCheckout, returnPath } from './checkout';

describe('checkout helper', () => {
  afterEach(() => {
    delete (window as unknown as { __gmPayHook?: unknown }).__gmPayHook;
  });

  it('refuses a finished order (no session)', async () => {
    await expect(openCheckout({ order_id: 'gm_1', payment_session_id: null, mode: 'sandbox' })).rejects.toThrow(/already finished/);
  });

  it('hands the session to Cashfree (test hook stands in for the SDK)', async () => {
    const hook = vi.fn();
    (window as unknown as { __gmPayHook: typeof hook }).__gmPayHook = hook;
    await openCheckout({ order_id: 'gm_2', payment_session_id: 'session_abc', mode: 'production' });
    expect(hook).toHaveBeenCalledWith({ order_id: 'gm_2', payment_session_id: 'session_abc', mode: 'production' });
  });

  it('knows which states are final', () => {
    expect(isFinal('created')).toBe(false);
    expect(isFinal('refund_pending')).toBe(false);
    expect(isFinal('paid')).toBe(true);
    expect(isFinal('refunded')).toBe(true);
    expect(returnPath('gm_3')).toBe('/payments/gm_3');
  });
});
