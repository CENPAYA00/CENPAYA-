# Approved navigation direction: implementation status

User-approved design: main destinations Home, Reels, Marketplace, Chat, Profile. Remove Create Post from bottom navigation and expose through Profile and existing sidebar. Keep Home posts-only. Boost is a contextual action on eligible product, service and (only when supported) post content; manage campaigns under Profile > My Promotions. Preserve the wallet in sidebar and financial flows.

## Committed components
- `src/components/CenpayaMainNavigation.tsx`: five-destination navigation component. **Not yet wired into Layout.**
- `src/components/CreatorActions.tsx`: reusable Profile/sidebar creator links, including My Promotions. **Not yet wired into Profile or Sidebar.**
- Existing `/reels`, `/create-post`, `/create-listing`, `/create-service`, `/boosted` and profile follower routes remain unchanged.

## Remaining integration
1. Replace bottom navigation block in `src/components/Layout.tsx` with `CenpayaMainNavigation unreadMessages={unread}` and remove unused `NavItem` and icon imports.
2. Add `CreatorActions` to `src/pages/Profile.tsx` without disturbing profile data fetching or tabs.
3. Add Create Post, Add Product, Offer Service, My Promotions to Sidebar; replace standalone Boost entry with My Promotions and preserve existing settings, wallet and role gates.
4. Add Boost actions only where content ownership and eligibility are verified. Existing `BoostModal` intentionally blocks social-post boosting; do not enable post payment until backend supports it.
5. Run TypeScript/Vite build, UI navigation tests, and staging verification. Do not merge while CI is failing.

No production or financial changes made.
