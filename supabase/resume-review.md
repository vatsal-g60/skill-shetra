# Interruption recovery — 27 November 2026

Subsequent progress: service Archive/Delete approval was received and migration
20261126193248_service_archive_and_safe_deletion was applied successfully. Local
deletion is enabled. See implementation-status.md for the latest deployment state.
The stopping point described below is the historical pre-approval state.

Work resumed from saved files, not from a reconstructed copy. The original backup
and original recovery document were not edited. Existing test accounts were not reset.

| Work | Saved locally | Live backend |
| --- | --- | --- |
| Navigation, payment explanations, plain-language messages | Implemented | No migration needed for display text |
| Archive/Activate service UI | Implemented | Existing archive guard still blocks open-order archiving |
| Delete service with history preservation | UI and reviewed SQL prepared, disabled | RPC and snapshot column absent |
| Four-day pending-order deadline | Draft updated against live function bodies | Still five days |
| Minimum 50-word buyer requirements | Frontend implemented; SQL draft corrected | Still original character checks |
| College-email OTP signup | Partial disabled frontend; verified-code retry fixed | Required onboarding RPCs absent |
| Warnings/suspension/ban/restore | Partial disabled owner UI; context failure handled | Owner action RPC absent |
| Persistent community | Not implemented | Session data remains |
| Moderation and wider role redesign | Intentionally deferred | Not applied |

The old invitation-only draft is now preserved under
superseded/20261124000100_secure_new_account_trigger.sql.disabled. Its SHA256 hash
was identical before and after moving. It cannot accidentally run with migrations/.

## Validation

- The lint process interrupted by the usage limit later returned exit code 0.
- Recovery code and navigation cleanup passed production build and lint.
  The final deletion-history refresh adjustment also passed build and targeted lint.
  Build emits the existing nonfatal bundle-size warning.
- Node assertions passed deletion blockers (pending, active, delivered, revision,
  disputed, unknown, held-after-completion), allowed settled states, unrelated
  service handling, word-count limits, exact domain matching, signup disabled by
  default, and valid username candidates.
- Read-only SQL expressions passed word-count checks for tabs, blank input, ordinary
  spaces and nonbreaking spaces. These checks did not execute migration functions.
- No local PostgreSQL test instance was found. Migrations have not been executed
  or end-to-end tested. Local frontend compilation does not establish backend safety.

## Exact stopping point

The first live approval still needed is the service lifecycle migration described
in service-lifecycle-approval.md. On approval, apply only drafts/service-deletion.sql
after rechecking preconditions, inspect resulting guards/grants, and enable the local
Delete feature. Do not delete a real listing as a test without specific permission.
The four-day deadline, signup and account enforcement remain separate approvals.
