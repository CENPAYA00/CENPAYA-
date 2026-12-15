import { supabase } from './supabase';

export type MyWalletBalance = {
  available_funds: number;
  referral_earnings_available: number;
  referral_pending_lock: number;
  referral_received_locked: number;
  updated_at: string;
};

export async function getMyWallet(): Promise<MyWalletBalance> {
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) throw new Error('Sign in to view your wallet.');

  const { data, error } = await supabase
    .from('wallets')
    .select('available_funds,referral_earnings_available,referral_pending_lock,referral_received_locked,updated_at')
    .eq('user_id', authData.user.id)
    .maybeSingle();

  if (error) throw new Error(`Wallet query failed: ${error.message}`);
  if (!data) throw new Error('Your wallet has not been created yet. Please contact support.');
  return data as MyWalletBalance;
}
