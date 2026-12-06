-- Migration: Introduce escrow-based milestone status lifecycle
-- Phases:
-- 1) Create new enum with strict ordered statuses
-- 2) Migrate existing milestone.status text values to new enum values
-- 3) Attach enum type to project_milestones.status
-- 4) Add payout_id and rejection_reason columns

DO $$
BEGIN
  -- Create new enum type for escrow lifecycle if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM pg_type WHERE typname = 'milestone_status_v2'
  ) THEN
    CREATE TYPE milestone_status_v2 AS ENUM (
      'LOCKED',           -- Future milestone
      'WAITING_FUNDS',    -- Current milestone, waiting for client deposit
      'ACTIVE',           -- Funded (escrowed), artist is working
      'REVIEW_PENDING',   -- Work uploaded, waiting for client review
      'REVISION_REQUESTED', -- Client requested changes
      'PROCESSING_PAYOUT', -- Client approved, transfer to artist in flight
      'COMPLETED',        -- Client approved & payout released
      'DISPUTED'          -- Escalated for admin intervention
    );
  END IF;
END
$$;

-- Add new columns to project_milestones if they don't exist
ALTER TABLE public.project_milestones
  ADD COLUMN IF NOT EXISTS payout_id text,
  ADD COLUMN IF NOT EXISTS rejection_reason text;

-- IMPORTANT:
-- project_milestones.status is text, and by the time this migration finally runs it
-- holds TWO generations of values at once. This migration was written before the
-- escrow code shipped, but was never applied; the application has been writing the
-- new uppercase values into the still-untyped text column ever since. So the column
-- now contains a mix of:
--
--   (a) legacy lowercase values, on rows predating the escrow code:
--       'pending', 'in_progress', 'submitted', 'revision_requested', 'approved',
--       'paid', 'disputed'
--   (b) current uppercase milestone_status_v2 values, on everything written since.
--
-- Both generations MUST be handled below. An earlier version of this file mapped
-- only (a) and sent everything else to ELSE 'WAITING_FUNDS' -- which would have
-- reset every live ACTIVE/COMPLETED/DISPUTED row to "awaiting funds" and asked
-- clients to pay a second time for work already delivered and paid for. CASE on
-- text is case-sensitive in Postgres, so the uppercase arms are not redundant.
--
-- Legacy mapping (a):
--   pending             -> WAITING_FUNDS
--   in_progress         -> ACTIVE
--   submitted           -> REVIEW_PENDING
--   revision_requested  -> REVISION_REQUESTED
--   approved            -> REVIEW_PENDING (pre-escrow approval: the work was accepted
--                         but no escrow release ever happened, so the client still has
--                         to approve-and-release. COMPLETED would claim a payout that
--                         was never made.)
--   paid                -> COMPLETED
--   disputed            -> DISPUTED
--
-- Current values (b) pass through unchanged.
--
-- Note PROCESSING_PAYOUT is created as part of the enum above rather than being left
-- to 20260806095705, which adds it with an IF NOT EXISTS guard and so becomes a no-op.
-- It has to exist here: rows already hold 'PROCESSING_PAYOUT', and the CASE below
-- cannot cast to a label the type does not yet have.

-- First, ensure all NULL/unknown statuses are set to a safe default
UPDATE public.project_milestones
SET status = COALESCE(status, 'pending');

-- The column currently carries a text default (NOT NULL + optional on insert).
-- Postgres refuses ALTER COLUMN ... TYPE while a default it cannot cast is attached:
--   ERROR: default for column "status" cannot be cast automatically to
--          type milestone_status_v2
-- Drop it first; the enum default is set at the bottom of this file.
ALTER TABLE public.project_milestones
  ALTER COLUMN status DROP DEFAULT;

-- Attach the new enum type to the status column
ALTER TABLE public.project_milestones
  ALTER COLUMN status TYPE milestone_status_v2
  USING (
    CASE status
      -- (a) legacy lowercase values
      WHEN 'pending' THEN 'WAITING_FUNDS'
      WHEN 'in_progress' THEN 'ACTIVE'
      WHEN 'submitted' THEN 'REVIEW_PENDING'
      WHEN 'revision_requested' THEN 'REVISION_REQUESTED'
      WHEN 'approved' THEN 'REVIEW_PENDING'
      WHEN 'paid' THEN 'COMPLETED'
      WHEN 'disputed' THEN 'DISPUTED'
      -- (b) current values, written by the app into the untyped column: keep as-is
      WHEN 'LOCKED' THEN 'LOCKED'
      WHEN 'WAITING_FUNDS' THEN 'WAITING_FUNDS'
      WHEN 'ACTIVE' THEN 'ACTIVE'
      WHEN 'REVIEW_PENDING' THEN 'REVIEW_PENDING'
      WHEN 'REVISION_REQUESTED' THEN 'REVISION_REQUESTED'
      WHEN 'PROCESSING_PAYOUT' THEN 'PROCESSING_PAYOUT'
      WHEN 'COMPLETED' THEN 'COMPLETED'
      WHEN 'DISPUTED' THEN 'DISPUTED'
      -- Anything unrecognised falls to LOCKED, the one state that offers no actions
      -- to either side. WAITING_FUNDS would invite a duplicate payment; LOCKED fails
      -- closed and matches normalizeMilestoneStatus() in src/lib/milestone-status.ts.
      -- NULL cannot reach here: the UPDATE above has already set it to 'pending'.
      ELSE 'LOCKED'
    END::milestone_status_v2
  );

-- Set a sensible default for newly created milestones:
-- first milestone in a project should typically start as WAITING_FUNDS,
-- later milestones will be created as LOCKED at the application layer.
ALTER TABLE public.project_milestones
  ALTER COLUMN status SET DEFAULT 'WAITING_FUNDS';

