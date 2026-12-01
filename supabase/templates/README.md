# Supabase email templates

Branded LiveSinger Shimla emails with a big, tap-to-select login code.
Paste them in Supabase → Authentication → Emails → Templates.

| Supabase template | File | Subject |
|---|---|---|
| Magic Link (login code for existing users) | `magic-link.html` | `{{ .Token }} is your LiveSinger Shimla login code` |
| Confirm signup (first-time users) | `confirm-signup.html` | `{{ .Token }} is your LiveSinger Shimla sign-up code` |

Notes
- Email apps block JavaScript, so there is no real "Copy" button. The code sits in its own box with `user-select: all`: one tap selects the whole code, then Copy. Gmail and iPhone Mail also often show their own "Copy code" / autofill suggestion because the subject contains the code.
- `{{ .ConfirmationURL }}` is a one-tap sign-in fallback that opens the site on the same device.
- Layout uses tables + inline CSS so it works in Gmail, Outlook and Apple Mail, with a dark-mode style for apps that support it.
