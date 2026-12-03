# Account invitations

> SUPERSEDED LOCAL PROPOSAL — do not apply or deploy these instructions.
> The current approved design is college-domain OTP signup. See campus-signup-plan.md.
> The old migration is preserved in superseded/ with a .sql.disabled extension.

Apply the reviewed migration, then deploy invite-student with APP_ORIGIN set to the exact frontend origin (no trailing slash). Only the function uses SUPABASE_SERVICE_ROLE_KEY. Allow the exact /activate and /reset-password redirect URLs in Auth settings. Configure the host to serve the frontend for both routes.

The invitation and recovery email templates must open the app with a token hash in the URL fragment. For app-issued emails use `{{ .RedirectTo }}#token_hash={{ .TokenHash }}`. For a Dashboard invitation without an explicit redirect use the configured frontend Site URL with /activate. Confirm the final link in a delivered email. The student submits their chosen password to redeem the link.

Platform staff bootstrap a new college administrator by inserting the approved normalized email, full name, college ID and college_admin role into private.account_approvals, then inviting that email through Auth. The existing college admin can use /admin/students. The approval must be claimed at Auth account creation within 24 hours. The emailed link has its own expiry. Already-created accounts can request a recovery link.

Before rollout, test with controlled mailboxes: campus domain validation, admin-only access, invitation email, password setup, used link, login, college/profile/wallet linkage and password recovery. Configure a mail sender capable of delivering to the university recipients.
