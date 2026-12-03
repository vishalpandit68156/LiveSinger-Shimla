# Login setup (Supabase dashboard)

Passwords, email codes, reset links and rate limits are all handled by Supabase Auth.
Passwords are hashed by Supabase (bcrypt); the site never stores them.

1. **SQL Editor** → run `migrations/005_verified_signup_unique_stage_name.sql` (unique stage names) and `006_optional_phone.sql` (mobile number optional at signup) and `007_admin_delete_singer.sql` (admin can delete singers).
2. **Authentication → URL Configuration → Redirect URLs** → add `https://livesingershimla.com/reset-password` (and `https://www.livesingershimla.com/reset-password` if www is used).
3. **Authentication → Emails → Templates → Reset Password** → paste `templates/reset-password.html`, subject `Reset your LiveSinger Shimla password`.
4. **Authentication → Sign In / Providers → Email**
   - Confirm email: **OFF** (signup is email + password, logged in straight away; the site checks the email format and that its domain can receive mail)
   - Minimum password length: 8, password requirements: letters and digits
   - Email OTP expiration: 3600 seconds (codes and reset links expire after 1 hour; each works only once)
5. **Authentication → Rate Limits** (defaults are fine; suggested):
   - Emails sent per hour: 30
   - Token verifications (OTP / links): 30 per 5 minutes per IP
   - Supabase also allows only one code or reset email per address every 60 seconds; the site shows a 60 s countdown.
6. Admin: add the admin email to `public.admin_emails` (see `002_admin_emails.sql`). Admin uses the same `/login` page and is sent to `/admin`.
