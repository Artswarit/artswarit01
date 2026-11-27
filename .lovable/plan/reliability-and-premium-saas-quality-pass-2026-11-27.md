# Reliability and Premium SaaS Quality Pass

Based on a read-only check of current code against `docs/COMPREHENSIVE_AUDIT_2026-08.md` and `docs/FLOWS.md`. Many audit items are already fixed. Below, only items confirmed open in code are listed as defects. Anything that depends on the deployed database is marked **Preflight**. No new business rules are introduced. Where a rule is missing, the item is marked **Needs owner decision**.

## 1. Confirmed open defects (verified in code)

| # | Severity | Defect | Source |
|---|---|---|---|
| D1 | Critical | Paid/exclusive artwork media is stored with public URLs. The unlock check runs only in the browser, so filtering the discovery feed does not protect the media file. | `src/hooks/useArtworks.ts:172-183`, `src/pages/ArtworkDetails.tsx:109-118`, migration `20260814090000` (keeps broad artwork SELECT) |
| D2 | High | Razorpay webhook idempotency is check-then-insert. The log insert error is ignored, and logs that are present but unprocessed get skipped on retry. | `supabase/functions/razorpay-webhook/index.ts:149-173` |
| D3 | High | The subscription webhook has no event-ID dedupe. | `razorpay-subscription-webhook/index.ts:192-254` |
| D4 | High | Stripe dedupes only on the unlock marker, not the event ID. Activation upsert errors are only logged. | `stripe-webhook-handler/index.ts:85-114, 219-233` |
| D5 | Medium | HMAC comparisons are not constant-time. | `razorpay-webhook:141`, `razorpay-subscription-webhook:36`, `verify-razorpay-payment:109` |
| D6 | High | `posthog-insights` accepts any `artist_id` without checking ownership (IDOR). | `supabase/functions/posthog-insights/index.ts:64-82` |
| D7 | High | Premium checks disagree: `AuthContext.isPremium` expects tier `'pro'`, but webhooks write monthly/yearly/lifetime. | `src/contexts/AuthContext.tsx:51` vs `stripe-webhook-handler:199-225` |
| D8 | High | Google OAuth drops the chosen artist role when a role already exists. | `AuthContext.tsx:205-238` `handleGoogleSignupProfile()` |
| D9 | High | Notifications can be inserted by any client (forgeable). Milestone notifications are written from the browser. | migration `20251223195754:53-57`, `MilestoneSubmissionDialog.tsx:205-209`, `MilestoneReviewDialog.tsx:304-312`, `DisputeDialog.tsx:186` |
| D10 | High | Account deletion runs client-side deletes on `payments` / `subscribers`. | `ClientSettings.tsx:418`, `ArtistSettings.tsx:337-338` |
| D11 | High | Artist payouts are enabled unconditionally and bank fields are not validated. | `create-artist-razorpay-account/index.ts:50-54, 88-93` |
| D12 | Medium | The "favor artist" dispute split is hardcoded at 85/15 and ignores Pro status. | `src/components/admin/DisputeSettlement.tsx:498-501` |
| D13 | Medium | Auto-approval has a handler but no schedule anywhere in the repo. | `supabase/functions/auto-approve-milestones/`, no cron migration |
| D14 | Medium | There is no subscription cancel/manage UI, although the endpoint exists. | `supabase/functions/customer-portal/index.ts` |
| D15 | Medium | Deliverables bucket has a size limit but no file-type (MIME) limit. | migration `20260810150000:73` |
| D16 | Medium | Stripe and Razorpay treat an artwork after unlock differently: Stripe archives it, Razorpay does not. | `stripe-webhook-handler:106-121` vs `razorpay-webhook:44-101` |
| D17 | Medium | Upload cancel: the helper supports it, but no form wires it up. | `src/lib/uploadWithProgress.ts:58-103` |
| D18 | Low | Checkbox is 18x18, below the 24x24 minimum (WCAG 2.2 2.5.8) and the 44px project standard. | `src/components/ui/checkbox.tsx:14-17` |
| D19 | Low | Emoji picker is a static list. | `ArtworkFeedback.tsx:11` |
| D20 | Low | `client_reviews` SELECT uses `USING (true)` while its name says "Artists can view". | migration `20260111123016:18-44` — **Needs owner decision** |

Already fixed (no work needed): payment resource binding in both verify functions, milestone transition trigger, dispute atomic lock and cap, blocking trigger, workflow notifications present, comment and review edit/delete, artist request form uses `CreateProjectForm`, audit viewer rendered, MCP imports.

## 2. Requires production / Supabase preflight (read-only first)

- Effective `pg_policies`, grants, RLS flags, and migration ledger. Migration `20260902090000` says "NOT YET APPLIED", and the repo has drifted from production.
- `function_task_mappings` policy: not defined in any migration, so it can only be checked in production.
- `storage.buckets` public flags for `project-files`, `milestone-submissions`, `message-attachments`, and `media`.
- Deployed cron jobs, to confirm whether D13 is really absent.
- Whether migrations `20260810120000`, `20260810140000`, and `20260810150000` are applied.

Preflight SQL (read-only): `select * from pg_policies where schemaname in ('public','storage')`, `select id, public, file_size_limit, allowed_mime_types from storage.buckets`, `select * from cron.job`, `select version from supabase_migrations.schema_migrations order by 1`.

## 3. Batches (narrow, in priority order)

**Batch 0: Test and CI gates (safe, no credentials)**
- Add a `typecheck` script. Re-include `src/lib/__tests__` in `vitest.config.ts`.
- Add lint, typecheck, and unit-test jobs to `.github/workflows/e2e.yml`, or add a new `ci.yml`.

**Batch 1: Webhook idempotency (safe to code; deploy needs preflight)**
- Migration: unique index on `webhook_logs.event_id`. Edge functions claim the event with `insert ... on conflict do nothing returning`, mark it `processed` on success, and let unprocessed events be reclaimed.
- Constant-time HMAC compare (D2–D5).
- Tests: Deno tests per function (`*_test.ts`) for duplicate, replay, bad signature, and failed-then-retry cases.

**Batch 2: Entitlement correctness (D7, D6, D8)**
- One shared server-defined premium predicate, matching the PROJECT_CONTEXT §5 rule: `is_active` and (`renew_at` null or in the future). Use it in `AuthContext` and `posthog-insights`, and add the artist ownership check.
- Fix the OAuth pending-role handling without overwriting an existing non-default role.
- Vitest tests for the premium predicate; Deno test for the ownership rejection.

**Batch 3: Paid media boundary (D1). Preflight plus owner decision**
- Store premium/exclusive originals in a private bucket and serve them via a signed-URL edge function that checks `artwork_unlocks` / membership server-side. Public listings use previews only.
- Needs an owner decision on preview format (watermark, blur, or low-res). Migrating existing objects requires production access.

**Batch 4: Server-owned mutations (D9, D10, D11)**
- Move notification inserts into SECURITY DEFINER triggers on milestone and dispute status changes, then drop the client INSERT policy.
- Move account deletion into an edge function that keeps payment records (no client deletes of ledgers).
- Payouts stay disabled until the Razorpay KYC status says active. Validate IFSC and account fields with zod.
- Requires preflight to confirm current policies.

**Batch 5: Workflow gaps (D12–D16)**
- Dispute split reads the fee from the same source as the payout function. **Needs owner decision** on Pro behavior.
- Schedule auto-approve via `pg_cron` with secret-header auth (preflight).
- Add "Manage subscription" to `SubscriptionManagement.tsx`, calling `customer-portal`.
- Add a deliverables MIME allowlist. **Needs owner decision** on which file types are allowed.
- Unify unlock/archive behavior. **Needs owner decision.**

**Batch 6: UI/UX, a11y, CLS (safe, no credentials)**
- Accessible names on icon-only buttons. Of 80 candidates, confirmed examples are `SocialShareButtons.tsx:32,42,52` and `ArtworkCardModern.tsx:191,198`.
- Review the 28 `<div onClick>` instances (for example `Navbar.tsx:194`, `ArtworkCard.tsx:240`, `MessagingModule.tsx:398,480`): convert to `<button>`/`<a>` per WAI-ARIA APG.
- One `<main>` per page, placed in the layout.
- `h-screen` → `h-dvh` where it means full height.
- Checkbox hit area of at least 24px (44px target).
- CLS: reserve space with `aspect-*` or width/height on the 61 candidate images, starting with `ArtistHeader.tsx:92,114` and `ArtworkDetails.tsx:516`. Measure before and after.
- Wire upload cancel (D17). Add `aria-live` to upload progress and to new chat messages.
- Apple HIG is used only as a reference for spacing, motion, and hierarchy. The homepage purple-blue slideshow hero stays untouched.

## 4. Commands and tests

```text
bunx tsgo --noEmit -p tsconfig.app.json
bunx eslint .
bunx vitest run
bunx playwright test --project=chromium
supabase--test_edge_functions (razorpay-webhook, razorpay-subscription-webhook, stripe-webhook-handler, posthog-insights)
supabase--linter after each migration
Playwright + axe-core on /, /explore, /artwork/:id, dashboards (keyboard pass, 375px and 1280px)
Lighthouse / web-vitals CLS on / and /artwork/:id (target CLS < 0.1)
```

## 5. Out of scope / not asserted

- Broad architecture items (duplicate identity tables, React Query migration, strict TS, FK indexes, migration replay) were not fully verified. They are not part of this pass.
- No live payment calls, no production data changes, and no migrations until the preflight results are reviewed.
- Email/push delivery, error monitoring, and the R2 move are separate projects.
