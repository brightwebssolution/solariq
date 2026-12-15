# SolarIQ administrator setup

Apply the Phase 6 migration to an authorized environment after backing up the database. Use a dedicated verified account with a unique password. Keep the authenticator and recovery procedure under the operator's control. Confirm the account UUID through the trusted Auth console before assigning the role. The following is an example for an authorized database operator using a bound UUID parameter.

```sql
insert into solariq_internal.administrators (user_id)
select id from auth.users where id = $1::uuid and email_confirmed_at is not null;
```

If the account does not already have a verified authenticator, supervise its first sign-in and enrollment from a trusted machine. The holder opens `/admin`, selects **Set up authenticator**, enters the displayed key into the authenticator and verifies a fresh code. Store the setup key only in the authenticator. Authorization checks use the resulting signed AAL2 session and the private membership row. The database RPCs deny normal users and AAL1 sessions independently of the website.

Use the same privileged database channel to revoke membership by verified account UUID. Revocation takes effect at the next RPC even if the browser still holds an AAL2 session. Database role assignment and revocation are audited. Avoid testing first on a production account. Hosted MFA enrollment and recovery require their own verification.

Portable station and solar generator ratings in the current public projection use the Nigerian market. Record nominal capacity, continuous AC output, a manufacturer HTTPS source, the verification date and internal evidence. Review the draft before verifying it. Publishing creates a new immutable snapshot. Archiving removes the public listing and its editorial page. An older saved calculation retains the copied equipment inputs.

Account support currently shows limited identity and lifecycle indicators. Workspace restrictions take effect through restrictive RLS policies, including for existing signed-in sessions. Recovery, sign-out and account deletion remain available. Product images require a recorded rights basis and are limited to validated RGB or RGBA PNGs up to 256 KiB and 1024 pixels per side. The server strips metadata and publishes the image only when its revision is published. Existing customer workspace data is not exposed through administrator reads.
