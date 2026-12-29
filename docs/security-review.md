# Security review

29 December 2026, before the first launch. Done by reading the code and trying attacks in tests; nobody outside the
project has looked at it. Repeat it when payments go live and after larger changes.

## Found and changed

| Finding | Change |
| --- | --- |
| All addresses of the sign-in library were open under `/api/auth/*`. Attempts sent there directly were limited for each visitor only, not for each account | Only the link that confirms an email address is left (`src/app/api/auth/verify-email`). A test in the rehearsal checks this |
| An IPv6 visitor has countless addresses and could use a new one for each attempt | Limits count the first half of an IPv6 address (`clientIp`) |
| Expired sessions, with IP address and browser, stayed in the database | Deleted by the job every minute, with old reset codes, limits and payment notices |
| Nobody could be forgotten | An admin can delete a client's details, and a setting does it by itself some months after the last visit |
| `/api/jobs` could be reached from the internet, protected only by its secret | The proxy answers 404; the job runner uses the inner network |
| The proxy would write the address of a failed request to its log, and a private link is a secret | Requests are left out of its log. The rehearsal checks this |

## Checked and found in order

- **Who may do what:** every action and page checks the role itself; admin functions do not compile without the check.
  Stylists get their schedule by their own account, never by an ID from the browser. Tests open every admin page as a stylist.
- **Private links:** signed with HMAC-SHA256, compared in constant time, replaced by raising a version. Not in the
  database, messages or logs. Those pages send no referrer. A short reference alone shows nothing.
- **Accounts:** passwords are hashed with scrypt and need 10 characters. Registering, resetting and booking give the same
  answer whether or not an address or number is known, and emails are sent after the answer, so its timing shows nothing.
- **Input:** each action, address and webhook is checked with Zod. Database queries are parameterised; there is no raw SQL
  made from text. React escapes everything shown; the one inline script escapes `<`.
- **Photos:** decoded and made anew, at most 60 million pixels, random names, served as `image/webp` with `nosniff`.
- **Payments:** the amount comes from the server. A webhook must be signed and only starts a check with the provider.
  Repeated and simultaneous calls act once. The pretend provider does not start on the live site.
- **Double booking:** refused by the database itself, also after a restore.
- **Server:** the website does not run as root and cannot change its own code. The database has no way to or from the
  internet. Backups are encrypted with a key that the server does not have.
- **Secrets:** none in the repository. The Docker image is built from a list of allowed files, without any `.env`.
- **Packages:** `npm audit` finds nothing. GitHub checks this on each push.

## Known limits

- The content security policy allows inline scripts, because Next.js adds them to pages. Escaping is what protects here.
- Admins sign in with a password only. Use a long one that is used nowhere else. A second factor would be a good next step.
- A session lasts seven days. On a shared computer, sign out.
- The website and the migrations use the same database user, which owns the tables.
- A flood of traffic would take the website down. A service in front of the server can help, and is the owner's decision.
- Chapa's signature has not been tried with a real account. If it differs, payments are still found by asking Chapa.
