/** Member loyalty wallet (cash credits from referrals and other programs). */
export type LoyaltyWallet = {
  id: string;
  user_id: string;
  balance_inr: number;
  lifetime_earned_inr: number;
  lifetime_spent_inr: number;
  currency: string;
  updated_at?: string | null;
};

export type WalletTransaction = {
  id: string;
  amount_inr: number;
  signed_amount_inr: number;
  direction: 'credit' | 'debit';
  transaction_type: string;
  status?: string;
  reference_type?: string | null;
  reference_id?: string | null;
  description: string;
  balance_after_inr: number;
  metadata?: Record<string, unknown>;
  created_at?: string | null;
  gym_id?: string | null;
};
