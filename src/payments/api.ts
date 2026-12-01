import api from '../utils/api';

/** Online payments (Cashfree). Amounts are whole rupees. */

export type OrderStatus = 'created' | 'paid' | 'failed' | 'expired' | 'refund_pending' | 'refunded' | 'partially_refunded';

export type PaymentOrder = {
  order_id: string;
  purpose: 'membership' | 'trainer_booking' | 'invoice';
  status: OrderStatus;
  amount: number;
  refunded_amount: number;
  payment_session_id: string | null;
  paid_at: string | null;
  method: string | null;
  mode: 'sandbox' | 'production';
  result: { membership_ids?: string[]; booking_id?: string; invoice_id?: string; conflict?: string };
  details: { gym_id?: string; gym_name?: string; trainer_name?: string; package_name?: string; invoice_number?: string; lines?: { plan_name: string; total: number }[] };
};

export type SharedInvoice = {
  invoice_number: string;
  gym_name: string | null;
  customer_name: string | null;
  items: { description: string; amount: number }[];
  total: number;
  paid: number;
  balance_due: number;
  status: string;
  due_date: string | null;
  online: boolean;
  mode: 'sandbox' | 'production';
};

export type PayoutAccount = {
  holder_name: string;
  account_last4: string | null;
  account_masked: string | null;
  ifsc: string | null;
  upi_id: string | null;
  verified_by_admin: boolean;
};

export type PayoutMonth = {
  period: string;
  gross: number;
  fees: number;
  commission: number;
  refunds: number;
  net: number;
  orders: number;
  payout_status: 'pending' | 'paid' | 'not_generated';
  payout_reference: string | null;
  paid_at: string | null;
};

type Env<T> = { data: T };
const d = <T,>(p: Promise<{ data: Env<T> }>) => p.then(r => r.data.data);

export const paymentsApi = {
  availability: (params: { gym_id?: string; trainer_id?: string }) =>
    d<{ online: boolean; enabled: boolean; mode: 'sandbox' | 'production' }>(api.get('/payments/availability', { params })),
  payMemberships: (body: { gym_id: string; plans: { plan_id: string; addon_ids: string[] }[]; auto_renew?: boolean }) =>
    d<PaymentOrder>(api.post('/payments/memberships', body)),
  payTrainer: (body: { trainer_id: string; package_id: string | null; start_date: string; user_notes?: string; session_type?: string }) =>
    d<PaymentOrder>(api.post('/payments/trainer-bookings', body)),
  payInvoice: (invoiceId: string, amount?: number) => d<PaymentOrder>(api.post(`/payments/invoices/${invoiceId}`, { amount })),
  sharedInvoice: (token: string) => d<SharedInvoice>(api.get(`/payments/invoices/share/${token}`)),
  paySharedInvoice: (token: string, amount?: number) => d<PaymentOrder>(api.post(`/payments/invoices/share/${token}`, { amount })),
  order: (orderId: string) => d<PaymentOrder>(api.get(`/payments/orders/${orderId}`)),
  payoutAccount: (gymId?: string) =>
    d<{ account: PayoutAccount | null; online_enabled: boolean }>(api.get('/payments/payout-account', { params: gymId ? { gym_id: gymId } : {} })),
  savePayoutAccount: (body: { holder_name: string; account_number?: string; ifsc?: string; upi_id?: string }, gymId?: string) =>
    d<{ account: PayoutAccount }>(api.put('/payments/payout-account', body, { params: gymId ? { gym_id: gymId } : {} })),
  payouts: (gymId?: string) =>
    d<{ months: PayoutMonth[]; commission_pct: number }>(api.get('/payments/payouts', { params: gymId ? { gym_id: gymId } : {} })),
};
