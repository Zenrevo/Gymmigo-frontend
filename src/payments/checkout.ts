import type { PaymentOrder } from './api';

/** Where Cashfree sends the payer back (also used by tests to skip the redirect). */
export const returnPath = (orderId: string) => `/payments/${orderId}`;

type CashfreeInstance = { checkout: (opts: { paymentSessionId: string; redirectTarget?: '_self' | '_blank' | '_top' }) => Promise<unknown> };

/**
 * Opens Cashfree's checkout for a started payment. Cashfree takes over the page and returns to
 * `/payments/:orderId`, which checks the result. The SDK script is loaded only when someone pays.
 */
export async function openCheckout(order: Pick<PaymentOrder, 'payment_session_id' | 'order_id' | 'mode'>): Promise<void> {
  if (!order.payment_session_id) throw new Error('This payment has already finished.');
  const testHook = (window as unknown as { __gmPayHook?: (o: typeof order) => void }).__gmPayHook;
  if (testHook) {
    testHook(order);
    return;
  }
  const { load } = (await import('@cashfreepayments/cashfree-js')) as { load: (o: { mode: string }) => Promise<CashfreeInstance | null> };
  const cashfree = await load({ mode: order.mode === 'production' ? 'production' : 'sandbox' });
  if (!cashfree) throw new Error('Could not load the payment page. Check your connection and try again.');
  await cashfree.checkout({ paymentSessionId: order.payment_session_id, redirectTarget: '_self' });
}

export const isFinal = (s: PaymentOrder['status']) => s !== 'created' && s !== 'refund_pending';
