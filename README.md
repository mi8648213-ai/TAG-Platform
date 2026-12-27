# TAG Platform

Responsive TAG website with Supabase authentication integration and protected member/admin pages.

## Included
- Public homepage and TAG level information
- Supabase email/password registration and login
- Member profile dashboard
- Admin-role gate
- Admin content manager for announcements, image uploads and programming/code examples
- Public homepage section for published content
- Supabase SQL schema with Row Level Security and referral-code profile field
- Setup instructions in `SETUP.md`

## Before use
This ZIP is not live until you create a Supabase project, run `supabase/schema.sql`, and add your Project URL and anon/public key to `assets/js/supabase-config.js`. Do not put a service-role key in browser code.

Financial features (payments, deposits, withdrawals, wallet credits, commissions and rewards) are intentionally disabled. No returns are guaranteed. Read `SETUP.md` before deployment.


Super Admin role governance is included: only the Super Admin can grant/revoke ordinary Admin access. See SETUP.md before deployment.
