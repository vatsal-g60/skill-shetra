# Implementation status — 27 November 2026

## Latest signup work (local only)

Signup now resumes across refreshes using a separate tab session. A pending
main login is routed to verification/profile setup before any campus data is
loaded. Failed or malformed onboarding checks fail closed; retries preserve an
already verified OTP and recover a successfully saved password. Existing account
setup does not overwrite its password/profile. Feature activation remains off.

The reviewed database foundation is in drafts/campus-signup.sql, NOT APPLIED.
It preserves the four test accounts, fixes role/domain assignment, requires OTP
plus password/profile completion, and adds database/Storage/RPC access gates.
It keeps registration disabled and requires separate specific approval; see
campus-signup-approval.md. SMTP is unconfigured/unknown and the owner has no
sending domain yet. Real OTP delivery and live integration remain untested.

The four-day refund change is understood: no acceptance or rejection within
four days of placing a new order means a full buyer refund on the scheduler's
next run (currently every five minutes). Live remains five days until its own
draft is approved/applied. The owner explicitly deferred account enforcement
(warnings/suspension/ban) for now; do not activate that feature in this batch.

The following sections include historical checkpoints; the newest status above
and the applied service migration record take precedence over older snapshots.

## Current deployment status

The user approved the service Archive/Delete update. It was applied successfully as
Supabase migration 20261126193248_service_archive_and_safe_deletion. Archive now
allows ongoing orders to continue; guarded deletion and order snapshots are installed.
The local Delete feature flag is enabled. Catalog/grant checks passed and before/after
data hashes confirm existing profiles, listings, orders, wallets and transactions were
preserved. Destructive user-flow testing has not been performed. See the applied SQL
in migrations/ and service-lifecycle-approval.md for the verification record.

The four-day/50-word backend update is prepared but still needs separate approval.
Signup, owner enforcement and community persistence remain pending. Earlier sections
below retain the review history; the service migration is no longer pending.

## Live review update

Supabase access restored. Read-only inspection confirms a five-day pending-order
deadline, active five-minute scheduler jobs, and an archive-blocking trigger that
must be removed for the agreed archive behavior. No live writes performed.
The first concrete approval request is service-lifecycle-approval.md; its SQL draft
has been updated against the actual FK, trigger, RLS and grant definitions.
The college domain is already jecrcu.edu.in. Four profiles remain, with three
settled orders and no wallet hold mismatch at inspection time.

Security advisor still flags 18 public SECURITY DEFINER functions callable by anon,
plus the same functions callable by authenticated. This advisory does not alone
prove unauthorized data access: ordinary order actions check caller identity,
but the two scheduled processors have no caller check and should be restricted
to their scheduler/service context in a separately approved hardening change.
Reference: https://supabase.com/docs/guides/database/database-linter?lint=0028_anon_security_definer_function_executable
Health advisor returned no notices. Leaked-password protection is disabled.
Both cron jobs recorded 288 succeeded runs in the inspected preceding 24 hours;
their internal exception handlers mean run success alone is not proof every
individual order was processed. No scheduler function was manually invoked.

The acceptance-and-requirements draft now includes the current live
notify_order_events and process_pending_order_deadlines definitions with deadline-based
wording replacing five-day text. Financial processing logic is retained. The draft
still requires separate approval, SQL deployment and end-to-end verification.
Signup's live account trigger still trusts role metadata and marks profiles verified
at Auth creation; keep public signup off until the replacement safeguards are ready.

## Interruption recovery review

The usage-limit interruption did not apply any pending database migration or lose
the saved frontend changes. The previously pending lint process exited successfully.
Read-only catalog checks still show no delete RPC or snapshot column, no signup
completion RPC, no owner action RPC, the original archive guard, and a five-day
deadline. Four profiles, three services and three orders remain at review time.

Recovery fixes made locally:
- Always clear busy state and close service confirmation dialogs on request failure.
- Prevent a repeat checkout submission while an order request is already pending.
- Retain verified OTP state when the subsequent onboarding lookup fails, so retry
  does not consume the code again. Invalid/missing onboarding responses fail closed.
- Handle owner-context network rejection without leaving the access check spinning.
- Correct SQL word counting around leading/trailing tabs and line breaks. Read-only
  SQL expressions verified 49-word, 50-word, blank and nonbreaking-space cases.
- Preserve the superseded invitation SQL byte-for-byte under superseded/*.sql.disabled;
  remove its obsolete navigation action and prevent its bookmarked route showing
  the old invitation form. Existing login/recovery routes remain available.

No feature flags were enabled. Signup persistence/resume across reloads and its
backend safeguards remain unfinished; the local retry fix does not complete signup.
Local lifecycle/domain/username/word-boundary checks pass. Real email delivery,
database migration behavior and live buyer/seller action tests remain pending.

## Local changes ready for browser review

- Dashboard uses View + Archive for active listings; inactive/archived listings
  can be activated. Legacy paused listings have no Pause action and can be
  archived or activated. Archive confirmation explains visibility and existing work.
- Archived listings appear only in the seller's dashboard/detail view, not profile
  listings or marketplace. Live service RLS still needs inspection for enforcement.
- Service View includes a Delete section. It is disabled until the reviewed backend
  is applied and VITE_SERVICE_DELETION_ENABLED=true. Known unresolved/held orders
  block deletion locally; server checks must remain authoritative.
- Routine payment and dispute messages rewritten. Payment explanation page at
  /how-payments-work links from Wallet and Service details. Escrow appears only
  in checkout and the explanation page. Platform-generated wallet/notification
  text is adapted for display; database records and user-authored text are preserved.
- Acceptance text uses the order's actual deadline instead of claiming five or
  four days before live behavior has been verified.
- Resolved dispute page has an Account conduct section. Warning, temporary
  suspension, indefinite ban, restore, reason and history UI is prepared but gated
  by VITE_ACCOUNT_ENFORCEMENT_ENABLED=false and a server owner-access check.
- Signup remains a disabled frontend draft; see campus-signup-plan.md.
- Buyer requirements enforce 50 words on the frontend; backend draft now prepared.

## Approval sequence (no SQL has been run)

1. Restore Supabase connection and run read-only catalog inspection using
   review-current-backend.sql. Inspect Auth and email settings separately. Review
   complete order-placement/settlement function definitions and scheduler jobs.
2. After catalog review, request approval for drafts/service-deletion.sql:
   nullable service link with ON DELETE SET NULL, saved service snapshot on retained
   orders, database guards for open orders/disputes, owner-only delete RPC and removal
   of direct browser DELETE privilege. Verify all incoming FKs, trigger interactions,
   snapshot write permissions and concurrent order creation before applying.
3. Request approval for drafts/acceptance-and-requirements.sql:
   four-day acceptance deadline for NEW orders and 50-word server validation.
   Existing deadlines remain unchanged. Confirm existing scheduler and transactional
   placement behavior before applying. No direct wallet edits or scheduler execution.
4. Prepare concrete signup migration after schema/permission review; approve that,
   SMTP/templates and Auth setting changes separately. Do not turn signup on first.
5. Prepare concrete account-enforcement migration after auditing all write paths.
   Approve that independently. No warning or account restriction has been applied.

## Account enforcement backend contract — not deployed

- owner_account_enforcement_context(p_dispute_id uuid): authenticated caller only,
  owner identity from a protected allowlist, never from editable user metadata or
  college_admin role alone. Return {can_manage, events}. Events cover both dispute
  participants, contain id/user_id/action/reason/created_at, and are ordered newest
  first. Deny non-owners; do not expose histories to arbitrary users.
- owner_apply_account_action(p_dispute_id uuid,p_user_id uuid,p_action text,
  p_reason text,p_days integer,p_request_id uuid): same owner check. Require a
  resolved dispute and a target participant, reject self-targeting/owner targets.
  Validate reason 20–2000 chars and suspension 1–365 days. Actions: warning,
  suspend, ban, restore. Store immutable audit history and persistent restriction
  state in one transaction; idempotent by owner/request UUID. Notify affected user.
- User designated Akash as owner test account (fe4011fc-1d6d-4c48-b6b5-7e6af5ec555e).
  Verify live identity before any allowlist insert. Do not grant every college_admin
  these powers. Broader role redesign remains deferred.
- Restrictions must be enforced in database and Storage, including existing
  sessions, service publication/reactivation, order placement/acceptance, and
  direct API requests. Keep appropriate existing-order resolution and wallet
  access available. UI-only account status is insufficient.
- Suspension expiration must restore effective eligibility without deleting audit
  history. Indefinite bans are reversible through an owner restore event.
- Audit all RPCs and policies before implementing: do not ship a status flag that
  privileged functions ignore. No account deletion, wallet seizure, or automatic
  punishment merely for losing a dispute.

## Remaining work beyond this local batch

- Live backend inspection, approval, deployment and real multi-account acceptance
  tests. SQL drafts are not verified migrations and must not be run as a batch.
- Signup completion/resume gate and cross-campus enforcement (see signup plan).
- Persistent community backend and UI integration, including posts, replies,
  likes, point accounting and permissions. Current community remains session-only.
- Content moderation is deliberately deferred; retain reminders about evasion,
  false positives and Hindi/English/Hinglish context. Broader role work deferred.
- Payment gateways later, after core wallet/order guarantees are tested.

Original backup and recovery document have not been edited. Existing test accounts
have not been changed by this batch.
