# Campus signup foundation — approval request

Prepared locally on 27 November 2026. NOT APPLIED.
Target: Skill Shetra / mozcipkcvztwdjcxdinp.
SQL: drafts/campus-signup.sql. Do not replay historical SQL files.

## Change requested

Apply this single transaction to install signup safeguards while leaving new
registration disabled:

1. Create private enrollment and rollout settings. Register the four existing
   accounts as legacy completed members. Do not change their IDs, login emails,
   passwords, roles, profiles, listings, orders, balances or transactions.
2. Replace the Auth account-creation trigger. Once signup is later enabled, only
   active partner-college domains may create accounts; the server assigns student
   role and college, unverified profile and zero tokens. User metadata cannot
   grant authority. While the switch is false, all new account creation is denied,
   including manual Auth admin creation. Existing logins keep working.
3. Add an Auth password-update trigger recording only the time of change for a
   pending enrollment. No password or password hash is copied. Final setup must
   follow a verified email OTP with a password change and valid profile fields.
4. Add readiness, onboarding-status and completion RPCs; enforce lowercase
   username uniqueness and normalized unique college domains.
5. Add restrictive access policies to public campus tables and Storage. Add a
   completed-membership guard to fourteen existing order/service action RPCs,
   preserving their business logic and aborting on intervening source changes.
   Anonymous callers lose execute permission on those action RPCs.
6. Revoke browser execution of both scheduled payment processors; retain server
   execution and the existing postgres cron jobs. Do not execute either processor
   or alter its settlement logic, schedule or deadline.

The migration does NOT enable Auth signup, change SMTP/templates, send email,
create/delete test accounts, alter passwords or balances, deploy frontend code,
or apply the four-day deadline or account-suspension features.

## Verification and limits

Before applying: recheck live schema, triggers, routine hashes, grants, existing
account prerequisites and cron owner; capture aggregate data hashes of existing
profiles, wallets, orders, transactions and services. Abort on unexpected drift.

After applying: inspect definitions, RLS, grants and enrollment rows, confirm
registration remains false, and compare data hashes. Use read-only role/JWT
simulation to check legacy access and anonymous restrictions without creating
sessions or invoking money-moving functions. Request separately scoped approval
for real new-account and buyer/seller write tests.

Local build, lint and five Node contract/domain/resume tests passed. A read-only
Postgres expression check confirmed each guard insertion preserves the fourteen
existing bodies except the added guard. This does not validate the full DDL or
Auth lifecycle. No local database is installed; actual trigger/permission and OTP
integration must be verified after approved deployment, before public activation.

## Remaining activation steps (separate approval)

The owner currently has no sending domain and SMTP is unconfigured/unknown.
Set up a sender domain and SMTP provider; verify DNS and delivery. Configure
signup/magic-link templates to show {{ .Token }}, keep email confirmation on,
using the prepared templates/campus-otp.html (not uploaded),
review password policy, rate limits, abuse controls and redirect URLs. Verify
password-recovery template compatibility with the existing reset route too.
Only then approve enabling Auth signup, the server rollout switch and frontend
flag for controlled testing with the owner's real college inbox. Do not assume
default Supabase email delivery can reach arbitrary students.

Official SMTP requirements: https://supabase.com/docs/guides/auth/auth-smtp
