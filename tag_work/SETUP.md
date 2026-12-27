# TAG Platform — secure backend setup

## What has changed
- Registration and login now use Supabase Auth (email/password).
- Member dashboard requires a signed-in account and reads the member profile from Supabase.
- Admin dashboard checks the database role; ordinary members are denied.
- Profile records are created by a database trigger, not by trusting browser input.
- Row Level Security (RLS) protects profile records.
- The old public bank-transfer details and simulated financial actions are removed from the public site.
- Deposits, withdrawals, wallet credits, commissions, rewards and payment collection remain **disabled**. This build does not promise income or guaranteed returns.

## 1. Create the backend
1. Create a Supabase project at https://supabase.com/.
2. In the project dashboard, open **SQL Editor**.
3. Run the complete contents of `supabase/schema.sql`.
4. Open **Project Settings → API** and copy the Project URL and anon/public key.
5. Open `assets/js/supabase-config.js` and replace the two placeholder values.
   - `SUPABASE_URL` = Project URL.
   - `SUPABASE_ANON_KEY` = anon/public key.
   - Never use the `service_role` or secret key in this file.
6. In Supabase **Authentication → URL Configuration**, set your deployed site URL and add the local test URL to Redirect URLs if needed.
7. In **Authentication → Providers → Email**, enable email/password and email confirmation.

## 2. Create the first administrator
1. Register your own account through the website and confirm the email.
2. In Supabase **Authentication → Users**, copy your user's UUID.
3. In SQL Editor, run this command after replacing the UUID:

```sql
update public.profiles
set role = 'admin'
where id = 'YOUR_AUTH_USER_UUID';
```

Do not add an admin selector to public registration. Only a trusted project owner should assign administrator roles.

## 3. Test before publishing
- Register using an email you control.
- Confirm the email, then log in.
- Confirm the member dashboard displays your profile and referral code.
- Open `admin.html` as a normal member: access must be denied.
- Promote a test account to admin and confirm the admin dashboard opens.
- Test invalid referral codes and duplicate email registration.
- Use test accounts and non-sensitive data only until security review is complete.

## 4. Hosting
Upload the contents of this folder (not the outer folder) to a static host such as GitHub Pages or Hostinger. The site requires internet access because Supabase JS is loaded from a CDN. Use HTTPS.

## Important limitations and compliance
This is a connected-authentication starter, not a complete financial platform. It does not process money or calculate/promise returns. Before collecting any fee or offering a referral reward, obtain independent Nigerian legal/compliance advice and document the genuine product/service, fees, refund rules, reward eligibility, complaints process, privacy policy and data-retention policy. Use a regulated payment provider with server-side payment verification/webhooks if payments are later approved. Never credit a wallet based only on a browser redirect or screenshot.


## Admin content manager (photos, text and code)
1. Run the complete `supabase/schema.sql` in the Supabase SQL Editor (including the TAG content and storage section at the end).
2. Promote your trusted account to admin using the SQL instruction above. Never expose a service-role key in the browser.
3. Sign in with that account and open `admin.html`.
4. Use **Content Manager** to publish announcements, upload JPG/PNG/WebP images (maximum 5 MB), or publish code examples with a language label.
5. Published items appear in the **Latest Updates & Resources** section on the homepage. Admins can delete saved entries.

Only administrators can publish or delete content. This is a simple content manager, not a full source-code editor or website page builder. Do not upload executable files or secrets.


## Super Admin and Admin roles
- After registering your own trusted account, promote it once to Super Admin in Supabase SQL Editor:
```sql
update public.profiles set role='super_admin' where id='YOUR_AUTH_USER_UUID';
```
- Run the full updated `supabase/schema.sql` after the original schema (it includes the role migration and secure admin-management RPC).
- Sign in again and open `admin.html`. Your Super Admin panel will appear.
- To promote another registered member, copy that member's UUID from Supabase Authentication → Users and use the Super Admin panel. You can also revoke an ordinary Admin's access.
- Ordinary Admins can manage content but cannot grant/revoke admin roles. Super Admin accounts cannot be changed through the website. Keep your Super Admin email/password secure and enable MFA in Supabase where available.

## Live Code Manager update
After deploying the updated files, open Supabase SQL Editor and run the **Live Code Manager** section at the bottom of `supabase/schema.sql` (or run the updated schema if this is a new project). HTML/CSS editing is available to Admin and Super Admin. JavaScript editing is restricted by database Row Level Security to Super Admin. The website loads active code from `tag_code` on page load. Review custom JavaScript carefully before saving: it executes in visitors' browsers.

## Bank Account Manager update

If you are updating an existing Supabase project, run the new `tag_bank_account` table section at the end of `supabase/schema.sql` in the Supabase SQL Editor. Admins can then set the official bank name, account name and 10-digit account number from Admin Dashboard. The active account details are publicly readable on the website by design; do not enter personal or temporary account details.
