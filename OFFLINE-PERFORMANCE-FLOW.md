# Offline / in-person performance bookings — design proposal

Status: **proposal, nothing built.** Written 2026-12-06.
Decisions marked **[DECIDE]** are yours; I have not guessed at them.

---

## 1. What the platform does today

Artswarit handles *digital* commissions. A `projects` row is the container; the
money and the lifecycle live on `project_milestones`:

    WAITING_FUNDS -> ACTIVE -> REVIEW_PENDING -> COMPLETED
                                   \-> REVISION_REQUESTED
                                   \-> DISPUTED

The artist uploads a file, the client reviews it, escrow releases. Three pieces
of machinery already exist and are worth reusing rather than rebuilding:

- **Escrow + payout** — `release-milestone-payout` holds funds per milestone and
  releases on approval.
- **Auto-approval** — `auto-approve-milestones` finds `REVIEW_PENDING` milestones
  whose `auto_approve_at` has passed and completes them. Driven by
  `projects.auto_approve_days`.
- **Disputes, reviews, activity logs** — all hang off `projects` / `project_milestones`.

Two tables are already booking-adjacent but thin:

- `artist_services` — `artist_id, title, description, starting_price`. A flat
  catalogue; no notion of a performance, duration or travel.
- `artist_availability` — `artist_id, date, status, note`. Its type is
  `AvailabilityStatus = 'available' | 'busy' | 'vacation'`
  (`src/hooks/useArtistAvailability.ts:7`), and the only writes come from the
  artist's own calendar — no project or payment code touches the table.
  **Nothing blocks a date when work is agreed**, so an artist can currently be
  double-booked.

## 2. Why a performance does not fit as-is

|  | Digital commission | Live performance |
|---|---|---|
| Deliverable | a file | an event that happened |
| "Done" trigger | artist uploads | the date passes |
| Time | a `deadline` | a date, a start time, a duration |
| Place | — | a venue, a city, travel |
| Late cancellation | annoying | the artist loses a sellable date |
| Proof | the file itself | photos, or the client's word |

The lifecycle still fits — but **`REVIEW_PENDING` must be entered by the clock,
not by an upload**, and cancellation needs real money rules.

## 3. Proposed shape

**Reuse `projects` + `project_milestones`. Do not build a parallel booking system.**
Escrow, payouts, disputes and auto-approval are the riskiest code in the product;
a second copy for bookings would double that risk and let the two drift apart.

### 3.1 Mark the project's type

Add to `projects`:

    project_type  text  NOT NULL DEFAULT 'digital'   -- 'digital' | 'performance'

Defaulting to `'digital'` leaves every existing row untouched.

### 3.2 New table: `project_bookings` (1:1 with a performance project)

    project_id             uuid  PK/FK -> projects(id) ON DELETE CASCADE
    event_date             date        NOT NULL
    start_time             time        NOT NULL
    duration_minutes       integer     NOT NULL
    venue_name             text
    venue_address          text        NOT NULL
    city                   text        NOT NULL
    state                  text
    pincode                text
    audience_size          integer
    travel_included        boolean     NOT NULL DEFAULT false
    accommodation_included boolean     NOT NULL DEFAULT false
    special_requirements   text                        -- sound, stage, power
    contact_name           text                        -- day-of coordination
    contact_phone          text
    performed_at           timestamptz                 -- set when confirmed
    cancelled_at           timestamptz
    cancelled_by           uuid -> auth.users(id)
    cancellation_reason    text

RLS mirrors `project_milestones`: the project's client and artist only. Note
`contact_phone` and `venue_address` are personal data — they should be readable
only once the booking is funded, not while browsing.

### 3.3 The lifecycle, mapped onto the existing enum

| Milestone status | Means, for a performance |
|---|---|
| `WAITING_FUNDS` | Requested. Client pays to confirm the date. |
| `ACTIVE` | **Booked.** Date is held; both sides are waiting for it. |
| `REVIEW_PENDING` | Event date has passed. Client confirms it happened. |
| `COMPLETED` | Confirmed (or auto-approved) -> payout released. |
| `DISPUTED` | No-show, or it did not happen as agreed. |
| `REVISION_REQUESTED` | **Not used.** You cannot re-perform a wedding. |

The only genuinely new machinery is one scheduled function — the same pattern as
`auto-approve-milestones`:

> find `ACTIVE` milestones on performance projects whose `event_date` is in the
> past; set them `REVIEW_PENDING` and stamp `auto_approve_at = now + N days`.

After that the **existing** auto-approve function completes them untouched. That
is the whole point of reusing the milestone model.

### 3.4 Blocking the date

When a booking's milestone reaches `ACTIVE`, insert an `artist_availability` row
for `event_date` with a new status `'booked'`, and remove it on cancellation.
That means extending `AvailabilityStatus` in `src/hooks/useArtistAvailability.ts`
and making search and the calendar treat `'booked'` as unavailable. Keep it
distinct from `'busy'`: `'busy'` is the artist's own choice and they may clear
it, whereas `'booked'` is backed by a paid booking and must not be removable by
hand without cancelling.

Without this, double-booking stays possible — and that is worth fixing whether or
not this feature is built.

## 4. Decisions I need from you

**[DECIDE 1] Cancellation and refunds.** The important one. A sketch, not a
recommendation — the percentages are a business call:

| When | Client cancels | Artist cancels |
|---|---|---|
| > 30 days before | full refund less gateway fee | full refund + artist penalty |
| 15–30 days | part refund | full refund + artist penalty |
| < 15 days | no refund — the date is gone | full refund + larger penalty |

What are the real tiers? And what is the penalty when an artist cancels — a
rating hit, a payout hold, a suspension?

**[DECIDE 2] One milestone or two?** One (full amount up front) is simplest. Two
(advance to hold the date, balance before the event) is what event bookings
usually do and is gentler on the client's cash flow. Two is more code, but maps
cleanly onto the existing sequential milestone chain.

**[DECIDE 3] Confirmation window.** How many days after the event before escrow
auto-releases? `projects.auto_approve_days` already exists — performances may
want a different default from digital work.

**[DECIDE 4] Proof of performance.** Required upload (photos/video via the
existing `project_files`), or optional? Requiring it protects the client in a
dispute; it also blocks payout when an artist performs and simply does not
upload. My suggestion: optional, but strong evidence if it comes to a dispute.

**[DECIDE 5] Commission.** Same platform cut as digital work, or different?

**[DECIDE 6] Travel and accommodation.** Folded into the artist's quoted price
(the flags stay informational), or separate line items? Folding in is far simpler
and I would start there.

## 5. Hard dependency — read this first

**This should not ship before the escrow migration is applied.** The milestone
lifecycle it builds on is broken in production right now:
`20260211120000_milestone_escrow_status.sql` was never applied, so
`project_milestones.status` is still free text and `payout_id` does not exist —
which means `release-milestone-payout` fails its own write today. Building a
booking flow on top of that would inherit the fault and make it harder to find.

Order of work: apply the migration (patched in commit `446ebd3`) -> confirm the
digital flow works end to end -> then build this.

## 6. Suggested phasing

1. **Schema** — `project_type`, `project_bookings`, `'booked'` availability, RLS.
2. **Booking request** — artist lists performance services and rates; client picks
   a date against real availability and requests; funding confirms and holds the date.
3. **The date passes** — scheduled function moves `ACTIVE` -> `REVIEW_PENDING`;
   client confirms or disputes; the existing auto-approve closes the rest.
4. **Cancellation** — per [DECIDE 1], refunds through the existing payment path.
5. **Polish** — calendar of upcoming bookings, day-of contact details, reminders
   before the event.

Steps 1–3 are the walking skeleton: a client can book, pay, and the artist gets
paid after performing. 4 and 5 can follow.
