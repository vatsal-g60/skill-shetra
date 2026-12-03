# Approval request: service archiving and deletion

Approved and applied 27 November 2026 (Asia/Calcutta).
Supabase migration version: 20261126193248; name: service_archive_and_safe_deletion.
The preconditions below describe the database before application.
Applied SQL record: migrations/20261126193248_service_archive_and_safe_deletion.sql.
Do not run the draft again. This approval covered only this migration,
not every file in migrations/ or any historical numbered SQL file.

## Behavior

- Remove the existing trigger that forbids archiving listings with open orders.
  Archiving hides a listing from other students and prevents new purchases.
  Existing orders continue. The seller can activate the listing again.
- Enable delete_own_service(uuid) for authenticated callers. It checks the actual
  authenticated seller ID and locks the service before checking order state.
- Reject deletion for unresolved orders, held payments, or open disputes.
- Before deletion, save the listing details on retained orders; then set their
  listing reference to null. Order IDs, titles, buyer/seller IDs, amounts,
  requirements, messages, delivery history, dispute history and transactions remain.
- Orders retain their original title, price, delivery days and revision allowance.
  The extra snapshot captures the listing as it exists at deletion time; it cannot
  reconstruct earlier edits to description or category.
- Remove direct browser DELETE and bulk TRUNCATE/trigger-creation/reference
  privileges on services. Delete is available only through the guarded RPC.
- Add a snapshot column and make the service reference nullable with ON DELETE
  SET NULL. This changes the schema now; snapshot data is written only when a
  seller later deletes a listing. That later action updates order updated_at.

## Confirmed live preconditions

- Four profiles remain, including Akash with college_admin role.
- JECRC University already has the active domain jecrcu.edu.in.
- Three services: one active with three settled orders, two archived without orders.
- Order statuses: one completed, one cancelled, one resolved; zero held-balance
  mismatches at inspection time. This is a point-in-time check, not a reservation.
- orders_service_id_fkey currently uses ON DELETE RESTRICT; no other incoming
  service foreign keys exist. service_id is currently NOT NULL.
- Services SELECT policy exposes active same-college listings or the seller's own
  listings. UPDATE checks ownership and college membership. No browser DELETE
  policy exists. orders and order_disputes grant only SELECT to authenticated.
- place_order locks the service FOR SHARE before creating an order and rejects
  inactive listings. delete_own_service takes FOR UPDATE, serializing with it.
- accept_order uses the order record, not service availability. Archived orders
  can therefore continue. Order UPDATE notifications fire only on status changes.

## Validation and limits

- Local build/lint and lifecycle unit assertions passed in the preceding batch.
- Live catalog, privileges, FK, trigger and order-placement logic reviewed.
- The migration executed successfully on Supabase. No local Postgres test instance
  was available. Destructive end-to-end tests have not been performed.
- Following approval: apply atomically, inspect the resulting schema/grants, enable
  VITE_SERVICE_DELETION_ENABLED locally, and build/lint again. Do not delete an
  existing user listing or create financial test orders without a specific test
  authorization. Browser/API permission and concurrent-action tests remain required.
- No automatic undo after a listing is deleted: preserving orders does not restore
  a deleted marketplace listing. Turning the feature flag off disables the UI but
  is not a complete database rollback. Restore old FK/NOT NULL only after confirming
  no null references exist; otherwise keep the history-preserving schema.

## Post-application verification

- Archive guard removed; preservation trigger installed; service_id nullable with
  ON DELETE SET NULL; snapshot column exists.
- anon cannot execute delete_own_service; authenticated can. Both roles lack direct
  DELETE/TRUNCATE on services and UPDATE of order snapshots. Neither can directly
  execute the private preservation function. Authenticated can read snapshots under RLS.
- Before/after aggregate hashes match for users, services, orders (excluding the new
  null snapshot field), wallets, and transactions. Counts remain 4 profiles, 3
  services, 3 orders. No existing listing was deleted or archived during verification.
- Local VITE_SERVICE_DELETION_ENABLED=true; other new feature flags remain disabled.
- Production build and lint passed; build retains the existing nonfatal bundle-size warning.
- Security advisor now lists the new authenticated-only SECURITY DEFINER function;
  that access is intentional and protected by its seller check. No new anon-callable
  function was introduced. Existing unrelated advisory findings remain pending.
  Reference: https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable

## Excluded from this approval

No existing service is deleted/archived during migration. No account, password,
wallet balance, financial transaction, deadline, signup setting or scheduler is
changed. The four-day deadline/50-word rule, signup, and account enforcement each
require separate approval.
