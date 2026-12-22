// CenPaya commerce launch configuration. This file does not change payment or database state.
export const COMMERCE_TABS = [
  { label: 'Marketplace', path: '/market' },
  { label: 'Freelance', path: '/services' },
  { label: 'Orders', path: '/my-orders' },
  { label: 'Wallet', path: '/wallet' },
  { label: 'Profile', path: '/profile' },
] as const;

export const COMMERCE_SIDEBAR = [
  { label: 'Subscription', path: '/subscribe' },
  { label: 'Referrals', path: '/referrals' },
  { label: 'AI Assistant', path: '/ai-assistant', comingSoon: true },
  { label: 'Saved', path: '/saved' },
  { label: 'Settings', path: '/settings' },
  { label: 'Support', path: '/support' },
] as const;

export const DEFERRED_ROUTES = [
  '/create-post', '/my-posts', '/reels', '/boosted', '/follow',
  '/activity', '/coupons', '/archive',
] as const;

// Proposed commercial terms; backend is authoritative for charges and eligibility.
// Never use frontend constants to calculate or authorize money movements.
export const PROPOSED_COMMERCE_TERMS = {
  currency: 'XAF',
  monthlyPremiumXaf: 1000,
  yearlyPremiumXaf: 6000,
  monthlyReferralRewardXaf: 500,
  yearlyReferralRewardXaf: 1000,
  freeSellerEscrowBasisPoints: 500,
  premiumSellerEscrowBasisPoints: 200,
} as const;
