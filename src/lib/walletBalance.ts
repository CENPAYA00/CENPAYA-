import { supabase } from './supabase';

export type MyWalletBalance = {
  available_funds: number;
  referral_earnings_available: number;
  referral_pending_lock: number;
  referral_received_locked: number;
  updated_at: string;
};

export async function getMyWallet(): Promise<MyWalletBalance> {
  const { data, error } = await supabase
    .from('wallets')
    .select('available_funds,referral_earnings_available,referral_pending_lock,referral_received_locked,updated_at')
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ?? {
    available_funds: 0,
    referral_earnings_available: 0,
    referral_pending_lock: 0,
    referral_received_locked: 0,
    updated_at: '',
  };
}
