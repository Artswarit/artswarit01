# Safe profile and settings permission compatibility

## Decision needed
Approve a coordinated, profile-only database and screen change before applying the restrictive profile permissions migration. No database changes were made in this review.

## Verified issue and current state
- Finding `fec61a64-e349-5658-876d-80c5808de783` is a confirmed **rollout compatibility defect**, not a reproduced live outage: the connected database currently grants authenticated users table-wide SELECT on `profiles`, including email and notification settings. `get_my_profile` does not yet exist there.
- `supabase/migrations/20260902090000_close_email_and_media_exposure.sql` would revoke that access, but its replacement `get_my_profile()` returns only `id`, `full_name`, and `email`. It cannot support the existing settings pages.
- Regranting all profile columns would undermine the privacy change. Repair requires coordinated database and screen changes, so it was not applied as a small monitoring fix.

## User-facing rules and inspected surfaces
Saved personal details must load for their owner without exposing private details to other people. Sign-in must be checked before starting or submitting a project request. Followers must load through a discoverable, privacy-safe directory. Private chat files must resolve authorized links. The chosen gradient slideshow must remain unchanged.

### Profile permission paths read in this review
| Source | Current behavior after the pending restricted grant |
|---|---|
| `src/components/dashboard/ClientProfile.tsx` initial load and realtime reload | Both SELECT * calls fail. |
| `src/components/dashboard/ClientSettings.tsx` initial load and realtime reload | Both SELECT * calls fail; private notification preferences need an owner-only read. |
| `src/components/dashboard/ArtistSettings.tsx` fetchProfile | SELECT * fails. |
| `src/components/billing/BillingAddressForm.tsx` fetchProfile | SELECT * fails; billing data stored in social_links requires privacy review before exposing any JSON to other users. |
| `src/hooks/useProfile.ts` fetchProfile | SELECT * fails. |
| `src/components/settings/RecoveryOptions.tsx` fetchRecoveryOptions | Reads two non-granted columns; only the phone and a boolean indicating existing codes are needed, never the stored recovery value. |
| `src/hooks/useArtworks.ts` profile lookup | Existing three-column RPC fits this caller, but its direct email fallback fails after revocation. |
| `src/contexts/AuthContext.tsx` refreshProfile / Google profile existence lookup | Explicitly selected columns are granted by the pending migration. |
| `src/contexts/CurrencyContext.tsx` fetchUserPreferences | Explicitly selected country/city/currency remain granted. |
| `public.get_my_profile()` in pending migration | Hard-filtered to auth.uid(), but too narrow for settings. |

No background profile reader was identified in these inspected paths. No payment, webhook, or settled-record changes are included.

## Narrow implementation batches
### 1. Database preflight and additive owner-only read
- Read the connected migration ledger, effective table/column grants, function definitions, and profile policies again; resolve the pending migration ordering before deployment.
- Use the migration tool to add a new, distinctly named owner-only settings RPC with an explicit return schema covering the existing page fields. Filter exclusively by auth.uid(); pin search_path; revoke execution from PUBLIC and anon; grant authenticated and service_role as appropriate.
- Return recovery_phone and a `has_recovery_codes` boolean, not recovery_codes_hash. Include existing notification/privacy preferences and owner billing settings without inventing new fields or policy.
- Leave the existing three-column `get_my_profile` contract intact for compatibility.
- Do not apply the unrelated paid-media/storage parts of the pending migration as part of this fix.
- Keep existing table permissions unchanged until screen compatibility is verified; never widen access to sensitive columns as a shortcut.

### 2. One owner reader, all affected pages
- Add a typed shared owner-profile reader and regression tests using existing test conventions.
- Replace the listed SELECT * and recovery-option reads, including realtime reloads, with the owner-only RPC.
- Preserve current save operations and page behavior. Do not expose recovery values in the browser. Show a clear load failure rather than silently treating failed reads as empty saved settings.
- Expected files: a new `src/lib/profile/` reader and test; ClientProfile, ClientSettings, ArtistSettings, BillingAddressForm, useProfile, RecoveryOptions; root AGENTS.md for the shared-reader rule.

### 3. Verification before restrictive permissions
- Add tests for owner-only results, non-owner/anonymous denial, complete notification preferences, billing reload, recovery status without secret values, and RPC error handling.
- On a disposable/staging database, test both current and restricted grants; verify every listed initial load and realtime reload still works.
- Run the changed unit files using `bun run test:unit -- <changed-test-paths> --maxWorkers=2`.
- Use automatic preview compilation, not a manual build/typecheck. Verify the fresh build log and signed-in browser flows with an authorized app session.
- Production owner sessions cannot be minted for this externally managed Supabase project; profile/settings, real follower-list, and attachment upload/download end-to-end checks need an authorized session or staging verification. Do not request passwords in chat.
- Apply only the scoped profile permission changes through the migration tool after the compatibility and privacy checks pass.

## Results of the other four monitoring checks
- **Chat attachments (`8ccb456f-e8d1-594e-a6b7-2bc0578bc96f`): stale.** Live message-attachments bucket exists and is private; upload/read policies exist. Current AttachmentPreview and AttachmentDisplayItem already resolve signed URLs. Dashboard chat, MessageArtistDialog and MessageClientDialog all use these shared renderers. No new upload or access change made; signed-in upload/download could not be exercised.
- **Homepage (`fac14bf0-4b8b-5146-8c8a-f50c84fbbbef`): stale.** Current slideshow has no photo/card layout, retains Join Now to /signup, and matches the recorded gradient-only preference. Browser checked after the loading overlay cleared.
- **Followers (`8c43dcd9-a197-5790-bf7f-0f9b4e8395fa`): repaired.** FollowersList now uses public_profiles rather than self-only public_users. Its basic-field query succeeds through the live Data API; the regression test displays another member. SavedArtists and ArtistTabs review identities already use public_profiles. Existing visibility rules are unchanged.
- **Signed-out requests (`3f666e30-781a-57e9-8a79-089bc4d5c7bf`): repaired.** ArtistTabs checks before opening a request; shared CreateProjectForm checks again before validation and mutations. SavedArtists entry checks a session before opening; ArtistProfile header already had a guard. ArtistProfile and ClientDashboard use the shared form; the legacy ArtistProfile mutation also already checks for a user. Browser verified the login prompt with no dialog and tests verify no database insertion.

## Test status for this review
- Two new targeted regression tests passed.
- The broader unit run found six pre-existing PayArtworkButton test failures: those tests search for “Confirm purchase”, while the current button is “Pay $50”. These unrelated payment tests and payment behavior were left unchanged.
- Automatic preview build log is clean. No real payment, file upload, settled-record mutation, or database change was performed.