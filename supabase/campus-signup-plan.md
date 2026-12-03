# Campus signup implementation status — 27 November 2026

Frontend and database foundation prepared locally. The signup SQL is NOT APPLIED.
No live Auth settings, email templates or accounts were changed for signup.
Do not enable VITE_CAMPUS_SIGNUP_ENABLED yet.
The /signup route can be reviewed locally; sending OTP is disabled by default.
The login link appears only when the feature is enabled. An additional server
readiness RPC must return enabled before the frontend sends a code.

## Agreed product behavior

- Initial signup domain: exactly jecrcu.edu.in (case insensitive). A student
  address may look like name.rollnumber@jecrcu.edu.in. Do not enforce a guessed
  name/roll-number regex. Owning the college mailbox is sufficient for now.
- Unsupported email message: “Skill Shetra isn’t available at your college yet.
  We will be coming soon to your college.”
- Email -> OTP -> password -> student-entered name and unique editable username
  -> skills and buying/selling preference -> login. Preferences do not restrict
  buying or selling permissions.
- Preserve all four existing test accounts and their IDs, passwords, roles,
  wallets, orders, and listings. Their jecrc.edu.in emails are legacy accounts,
  not a domain to allow for new signup. Do not force legacy accounts to reverify.
- Username suggestions are candidates, not guaranteed available. Reserve the
  chosen lowercase username atomically in the database; retry on conflict.
- Every live Supabase change needs the user's specific approval.

## Superseded implementation

The invitation-only files account-invitations.md, functions/invite-student,
and superseded/20261124000100_secure_new_account_trigger.sql.disabled describe an older
proposal. DO NOT deploy that migration or function for this flow. They require
an invitation approval and conflict with open enrollment on approved domains.
Inspect actual live deployment history before retiring or replacing anything.

The obsolete SQL draft was moved byte-for-byte out of migrations/ during the
interruption recovery review so a future migration command cannot apply it by mistake.

## Required backend work before enabling the feature

1. Read live Auth settings, triggers, columns, constraints, grants and RLS policies.
   Confirm legacy college membership and map the new domain to the intended college
   ID without rewriting existing accounts. Confirm unique college-domain mapping.
2. Enforce the active partner-domain allowlist server-side at Auth creation,
   including direct signUp and OTP calls. Never trust supplied metadata for role,
   college, verified status, or onboarding completion. New users are students.
3. Replace unsafe account-creation behavior. OTP requests can create unconfirmed
   Auth users before verification; do not mark their profiles verified or grant
   campus access merely because the Auth row exists. Give no initial test tokens.
4. Enforce verified email, completed onboarding, and trusted college membership
   in database and Storage permissions. Keep legacy account access intact. Scope
   services, profiles, searches, leaderboards, community, orders and files to the
   proper campus and participants. Audit existing update policies to prevent
   changes to role, college, verified status, completion state, or wallet values.
5. Handle interrupted onboarding and refresh. The App gate and signup resume
   screens are now implemented locally behind the disabled feature flag. The
   database foundation below supplies the authoritative completion/access RPCs.
6. Add the narrowly scoped RPCs below, hardened search_path and explicit grants.
   Username uniqueness must be enforced by a constraint/index after checking
   legacy names for conflicts. Do not silently rename legacy accounts.
7. Configure reliable SMTP, OTP templates using {{ .Token }}, expiry, server-side
   request/verification rate limits and abuse controls. Test delivery to a real
   approved-domain inbox. Existing fictional addresses cannot receive email.
8. Enable signup in Auth only after the domain and account protections are in
   place. Enable frontend flag last, following explicit approval.

## Frontend RPC contract (not deployed)

- campus_signup_status(p_email text): returns JSON { enabled: boolean }.
  Available anonymously; checks active partnership and rollout readiness without
  exposing whether an individual account exists. Must not return true before
  all protections are installed. Does not substitute for Auth creation enforcement.
- campus_onboarding_status(): authenticated caller only; returns JSON booleans
  complete, can_access, email_verified, otp_verified, password_ready and email.
  This is deliberately available before completion so setup can resume safely.
  Completed accounts are directed to login without overwriting their profile or
  password. Incomplete accounts may resume setup through email verification.
- complete_campus_signup(p_full_name text, p_username text, p_skills text[],
  p_interest text): verified caller only; locks the caller's pending profile,
  checks confirmed email and active approved domain against auth.users, confirms
  an Auth password change after this session's OTP verification, validates name
  1–120 characters, username ^[a-z][a-z0-9_]{2,29}$,
  bounded skills, and preference buy/sell/both. Atomically reserves username and
  completes onboarding. Derives college and student role server-side. No caller ID,
  role, or college argument is accepted. Repeat calls must not modify completed
  legacy users. Return SQLSTATE 23505 for a username collision.

The standalone signup UI uses an isolated Auth client with tab sessionStorage,
so refresh resumes setup without replacing the main test-account session. It
stores Auth session tokens, never passwords. Closing the tab requires a fresh
OTP (or login followed by verification) to resume. A pending main login uses
its existing client and loads no campus data until can_access is true. Passwords
are sent directly to Supabase Auth, never stored in application tables/storage.

## Prepared foundation and rollout boundary

See drafts/campus-signup.sql and campus-signup-approval.md. The draft:
- Adds private enrollment state and registers existing accounts as completed
  legacy members, without rewriting profiles, credentials or financial records.
- Leaves the database registration switch false. The new Auth creation trigger
  rejects unapproved domains and ignores supplied role/college/verified metadata.
- Records only the time of an Auth-managed password change, never its password
  or hash. Completion requires email OTP proof and a subsequent password change.
- Adds restrictive RLS to campus data and Storage plus access guards on fourteen
  reviewed SECURITY DEFINER action RPCs. The guard patch aborts if any reviewed
  routine body changed. Its original payment/order logic is preserved.
- Restricts both global scheduled payment processors to server/scheduler access;
  existing postgres cron jobs remain authorized. No processor is invoked.
- For new accounts, excludes sessions created before completion except the OTP
  session that completed setup. Legacy accounts keep their current access.

Owner confirmed SMTP is not configured/unknown and no sending domain is owned.
Custom email delivery is still a rollout prerequisite. Choose an owned sending
domain and SMTP provider, verify its DNS, enter credentials directly in Supabase,
then review OTP templates (both signup confirmation and magic link), expiry,
rate limits, password policy and redirect URLs. Do not enable public signup or
send a real OTP before separate approval. Keep email confirmation enabled.
The local templates/campus-otp.html is ready for both Confirm signup and Magic
Link templates, with subject "Your Skill Shetra verification code". It is not
uploaded. It deliberately omits a fixed expiry until the live setting is reviewed.

The current connector exposes SQL and catalog checks, but no Auth configuration
endpoint. SMTP/Auth settings must be inspected through a supported settings
interface before claiming their live values. Never request credentials in chat.

Local checks: lint/build and five Node tests pass. Read-only SQL expressions
confirmed the guard transformation preserves all fourteen existing routine
bodies apart from the added guard. No local Postgres runtime was available;
the DDL, Auth triggers, RLS integration and end-to-end OTP flow are not yet run.

## Verification required

- Correct domain, mixed-case input, unsupported domain, deceptive suffix/subdomain.
- OTP delivered, invalid/expired OTP, resend cooldown and backend rate limiting.
- Password mismatch and Auth password policy failures.
- Username collision under simultaneous submissions, invalid names and usernames.
- Refresh/close at every step; incomplete accounts cannot access campus data.
- All four legacy logins and existing records survive unchanged.
- Direct API attempts to bypass domain restrictions, complete status, or campus isolation.
- Existing verified account using signup does not have its password/profile overwritten.
- Two separate campuses cannot read each other's private data or create cross-campus orders.

Official references: https://supabase.com/docs/guides/auth/auth-email-passwordless
and https://supabase.com/docs/reference/javascript/auth-verifyotp
