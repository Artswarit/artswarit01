# ad410895-a5fb-4009-8f40-d50b67eab824 — Guidelines

## Components

The design system exports these components — import them from `@ws-iqd52odfjndgvel2cfhq/ad410895-a5fb-4009-8f40-d50b67eab824` and compose them before building anything from scratch:

`AdminContent`, `AdminDashboard`, `AdminEngagement`, `AdminEscrow`, `AdminFilters`, `AdminFinance`, `AdminOperations`, `AdminOverview`, `AdminRevenue`, `AdminShell`, `AdminSidebar`, `AdminSystem`, `AdminTopBar`, `ArtistSelectionModal`, `AuditLog`, `ContentModeration`, `DisputeSettlement`, `EscrowVolumeChart`, `KpiCard`, `OverviewKpis`, `OverviewSection`, `PlatformHealthPanel`, `RecentActivityFeed`, `RevenueTrendChart`, `SavedArtworks`, `SubscriptionGrowthChart`, `SubscriptionManagement`, `TopCategoriesChart`, `UserGovernance`, `UserGrowthChart`

Per-component details (import stanzas, props, variants, examples) live in `.lovable/rules/libraries/{slug}/components.md` — on disk, not auto-loaded. Read that file or the component source when the name alone isn't enough.

## Theme Files

The design system's theme is delivered through the following files. The author's original source files carry the full wiring the design system needs — variable declarations, framework-specific directives, provider objects, etc. — and are the canonical import target.

- `@ws-iqd52odfjndgvel2cfhq/ad410895-a5fb-4009-8f40-d50b67eab824/index.css` (source — preferred import)
- `@ws-iqd52odfjndgvel2cfhq/ad410895-a5fb-4009-8f40-d50b67eab824/styles/homepage-hero.css` (source — preferred import)
- `@ws-iqd52odfjndgvel2cfhq/ad410895-a5fb-4009-8f40-d50b67eab824/dist/tokens.css` (auto-generated flat list of CSS custom properties — a raw-values fallback only; does NOT carry framework-specific wiring that the source files above provide)

