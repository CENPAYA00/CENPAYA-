# Navigation integration gates

This is an intentionally **failing acceptance test** until all three existing components are integrated. It must not be presented as passing or merged into main.

1. `Layout.tsx`: replace the old five-slot navigation with `<CenpayaMainNavigation unreadMessages={unread} />`. Preserve the current auth, notification, admin, sidebar and wallet-related behavior. Remove obsolete `NavItem` and `Plus` imports.
2. `Profile.tsx`: import and render `<CreatorActions />` below `<ProfileHeader />`, preserving posts/listings/services and avatar workflows.
3. `Sidebar.tsx`: add `Create Post` under Create & Manage; keep Reels and Wallet; rename `Boost` to `My Promotions` while keeping `/boosted` for campaign management; add product and service creation links.
4. Run `node --test tests/cenpaya2-navigation.test.mjs` and `npm run build`. Existing CI is failing and the exact build errors remain unverified.
5. Staging test sidebar open/close, five navigation destinations, profile creator actions, boost eligibility and no financial mutations.

This commit contains tests and requirements, not the three UI integrations. Never deploy while the acceptance test fails.
