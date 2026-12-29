# Architecture

Status: approved with changes on 27 December 2026. All six phases are built. Live is not deployed; a free demo is described in `docs/demo.md`.

## 1. Overview

```
 Browser (/en, /am, /om)
        |
        v
 Next.js app
   Public pages ......... static, refreshed when the admin edits content
   Booking + manage ..... server actions, Zod, rate limits
   Dashboards ........... /admin (ADMIN), /stylist (STYLIST)
   Route handlers ....... webhooks, scheduled jobs, health
        |
        v
 Server modules (src/server)
   booking   payments   notifications   auth   content   audit
        |        |            |
        |        |            +--> EmailAdapter (SMTP)
        |        +---------------> disabled | MockChapaProvider | ChapaProvider
        v
 PostgreSQL (bookings, content, notification queue, rate limits, audit log)
```

One application and one database, with no Redis or external queue. A scheduler calls a
secret-protected job endpoint every minute to release expired holds, reconcile pending payments,
send queued messages and send reminders.

```
messages/{en,am,om}.json     interface text
prisma/                      schema, migrations, seed.ts, seed-data.ts
src/app/[locale]/            (public), book, manage, account, admin, stylist
src/app/api/                 auth, webhooks, jobs, media, health
deploy/                      server setup, backup, restore and their rehearsal
src/components/              ui, site, booking, dashboard
src/lib/                     pure logic: slots, ethiopian calendar, phone, money
src/server/                  server-only modules listed above
tests/                       unit, integration, e2e
```

## 2. Versions (npm, checked 27 December 2026)

| Package | Use | Newest | Reason if different |
| --- | --- | --- | --- |
| next / react | 16.5.3 / 19.3.1 | same | |
| tailwindcss, next-intl, zod | 4.3.5, 4.17.5, 4.6.7 | same | |
| vitest, @playwright/test | 5.1.2, 1.66.1 | same | |
| prisma + @prisma/client | 7.10.1 | 8.0.1 (CLI only) | `@prisma/client` latest is still 7.10.1; 8.0.1 was published on 22 December |
| typescript | 6.0.3 | 7.1.2 | the Next.js lint tooling requires below 6.1 |
| eslint | 9.39.5 | 10.17.0 | `eslint-plugin-react` supports up to 9 |
| better-auth | 1.7.32 | same | supports Prisma 5 to 7, not 8 |
| nodemailer | 11.4.1 | same | |

ESLint 9 no longer receives updates. It is only a development tool; move to 10 when the Next.js lint
plugins support it. npm overrides lift `effect` and `mysql2`, pulled in by the Prisma CLI, to versions
without known vulnerabilities.

## 3. Database

The schema is [`prisma/schema.prisma`](../prisma/schema.prisma). Prisma cannot express these rules, so
the first migration adds them in SQL:

```sql
CREATE EXTENSION IF NOT EXISTS btree_gist;
ALTER TABLE "Booking" ADD CONSTRAINT booking_time_order CHECK ("endsAt" > "startsAt");
ALTER TABLE "Booking" ADD CONSTRAINT booking_no_overlap EXCLUDE USING gist (
  "stylistId" WITH =, tstzrange("startsAt", "endsAt", '[)') WITH &&
) WHERE (status IN ('HELD', 'CONFIRMED', 'COMPLETED'));

CREATE UNIQUE INDEX payment_one_paid_deposit ON "Payment" ("bookingId")
  WHERE purpose = 'DEPOSIT' AND status = 'PAID';
```

Without a lock, many simultaneous inserts are still refused correctly, but PostgreSQL ends some of them as
deadlocks after a one-second wait. Locking the stylist first (section 5) keeps refusals fast and clear.

It also adds checks on phone format, amounts, opening hours and single-row tables.

| Group | Tables |
| --- | --- |
| Better Auth | User, Session, Account (password hash), Verification (hashed reset tokens) |
| Clients | Client: phone is indexed, not unique; `mergedIntoId` records a merge |
| Services | Service, Stylist, StylistService, and translations with a `needsReview` flag |
| Availability | BusinessHours, StylistHours, TimeOff |
| Bookings | Booking: saves contact details, service names, price, duration and refund terms |
| Payments | Payment (one row per attempt), WebhookEvent |
| Content | MediaAsset, GalleryItem, SiteSettings, and translations |
| Operations | Message, AuditLog, RateLimit, DatabaseInfo |

### Clients and guests

- A guest booking never edits a client. It joins an existing client only if that client has no account
  and has exactly the same phone and name. Otherwise it creates a new client.
- A guest booking is never attached to a client who has an account, even if the phone matches, so
  neither side sees the other's bookings.
- An admin merge moves bookings to the kept client, sets `mergedIntoId` on the other, and is audited.
  Contact details saved on past bookings do not change.

## 4. Page map

Every path is prefixed with `/en`, `/am` or `/om`. `/` redirects to the saved language, then the
browser language, then English.

| Area | Paths |
| --- | --- |
| Public | `/`, `/services`, `/stylists`, `/gallery`, `/about`, `/contact`, `/privacy`, `/terms` |
| Booking | `/book` (service, stylist, date and time, details, payment), `/book/confirmation/[reference]` (details need the private cookie or link, see section 7) |
| Test only | `/test-checkout/[txRef]` (stands in for Chapa's page; 404 unless payment mode is mock) |
| Guest link | `/manage/[token]` (view, reschedule, cancel) |
| Sign-in | `/sign-in`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email` |
| Client | `/account` (own bookings and contact details) |
| Stylist | `/stylist` (own schedule, day and week) |
| Admin | `/admin` (calendar), `/admin/bookings`, `services`, `stylists`, `hours`, `time-off`, `gallery`, `clients`, `payments`, `reports`, `settings`, `audit-log` |
| No language | `/api/auth/verify-email`, `/api/webhooks/chapa`, `/api/webhooks/mock-chapa` (404 unless payment mode is mock), `/api/jobs`, `/api/media/[name]` (uploaded photos), `/api/health`, `/sitemap.xml`, `/robots.txt` |

## 5. Booking flow

1. Available slots = business hours, within stylist hours, minus time off and existing bookings,
   where the full duration fits. "Any available" merges qualified stylists and assigns the one with
   the fewest bookings that day.
2. Creating a booking runs in one transaction: lock the phone number, then every stylist who could take the
   visit in ID order, mark their expired holds `EXPIRED`, recheck availability, insert. With all of them
   locked, "any available" falls to the next free stylist by itself. The constraint rejects anything that
   still overlaps, and the client is offered other times. The form carries an ID that becomes the booking ID,
   so sending it twice gives one booking.
3. Pay at salon creates a `CONFIRMED` booking. A deposit creates a `HELD` booking for 10 minutes.
4. Adding time off takes the same lock and lists any bookings it conflicts with.
5. Rescheduling updates the row in one step, so the old time is not lost if the new one is taken. When
   the stylist changes, both stylists are locked in ID order, so two reschedules cannot deadlock.
6. Changing hours or a stylist, or adding time off, first shows the admin the coming visits that no longer fit.
   Saving again confirms exactly those visits; if the list has changed meanwhile, it is shown again. The visits
   stay booked until the admin moves or cancels them.
7. An admin uses `/book` too, for clients on the phone or in the salon: no shortest notice, no limit for one
   phone number and no deposit. The booking is written to the audit log.

The choices made on `/book` are kept in the address (`?service=…&stylist=…&date=…&time=…`), one step at a time.
Nothing is stored until the client confirms.

### Messages

- Every message is an email, queued in the transaction of the change it tells about: booked, moved, cancelled,
  reminder (24 hours before), deposit returned, and for the salon's own address "a deposit must be returned".
  Text messages need a provider first; there is no SMS code yet.
- `POST /api/jobs` with `JOB_SECRET` sends them. Two runs never take the same message. A failed one is tried again
  after 1, 5, 30, 120 and 720 minutes. If the server stops in the middle of sending, a message can arrive twice.
- Cancelling or rescheduling sets that booking's queued reminders to `CANCELLED` in the same transaction.
- Reminder dedupe keys include the start time: `reminder:<bookingId>:<startsAt>:<channel>`.
- Just before sending, the job rechecks that the booking is confirmed and the time is unchanged.
- Email is optional. Without it, the confirmation page shows the private link with copy and WhatsApp
  share buttons, and says that no email will arrive.

## 6. Payments

`PaymentProvider`: `initialize`, `verify`, `parseWebhook`, `cancel`, `refund`, `verifyRefund`.

The client chooses between paying at the salon and paying a deposit. A deposit holds the time, opens the provider's
page, and the visit is booked when the provider itself confirms the money. That question is asked from three places,
all through `checkPayment`: a webhook, the client coming back to the page, and the job every minute. It can run any
number of times at once and acts once.

- The job closes the payment page of a visit that is no longer held, and keeps asking about every unpaid payment for
  24 hours, because money can still arrive. Late money books the visit if the time is free, and is due back otherwise.
- An amount, currency or reference that does not match never books a visit; the money is due back.
- `REFUND_DUE` waits for a person. `refundPayment` asks the provider once and writes the audit log; the job then
  follows it to `REFUNDED`. `refundError` says what needs a look: `REFUSED`, `REVERSED` (both can be asked again) or
  `UNCONFIRMED` (the answer was lost; asking again could pay twice, so the admin checks with the provider first).
- In the admin, a refund offers only the steps that are safe: ask the provider (`ask`), record money given back by hand
  (`byHand`), wait (`waiting`), or first check with the provider (`unconfirmed`, also when no answer is stored after
  10 minutes). Only the last one can ask a second time.
- A payment recorded by mistake at the salon is cancelled, not deleted. When a visit is cancelled, money paid at the
  salon becomes `REFUND_DUE` too.
- Payments made with a Chapa test key are `isTest`. The live site does not start with such a key.

| Environment (`APP_ENV`) | Allowed payment modes | Default |
| --- | --- | --- |
| `development`, `test` | disabled, mock, chapa | disabled |
| `demo` | disabled, mock | disabled |
| `live`, missing or unknown | disabled, chapa | disabled |

- With `disabled`, the site starts normally and offers only "pay at salon". A mode that is not allowed
  stops the server from starting.
- The demo site has its own database and shows a demo label on every page. `DatabaseInfo` records which
  environment a database belongs to, and the server refuses to start against another one's database.
- Deposits appear only when the mode is mock or chapa and the admin has enabled them.
- Confirming requires server-side verification that status, amount, currency and reference match.
- Money becomes `REFUND_DUE`, and the admin is alerted, when it arrives for a cancelled booking, for an
  expired hold whose time is taken, or as a second payment of the same deposit.
- The admin records the balance paid at the salon as a `BALANCE` payment. Reports use payments that are
  `PAID` and not `isTest`.

### Deposit policy (mock, editable)

| Case | Deposit |
| --- | --- |
| Client cancels before the change cutoff | refundable |
| Client cancels after the cutoff | not refundable |
| No-show | not refundable |
| Salon cancels | always refundable (fixed, not a setting) |

The policy is shown before payment and saved on the booking, so later edits do not change what the
client accepted.

### Chapa

From developer.chapa.co: `POST /v1/transaction/initialize`, `GET /v1/transaction/verify/<tx_ref>`,
`PUT /v1/transaction/cancel/<tx_ref>`, `POST /v1/refund/<tx_ref>`. Phone format is `09...` or `07...`.
Webhooks use HMAC-SHA256 in `x-chapa-signature` and `chapa-signature` and are retried up to 10 times.
The docs do not make clear whether the signing secret is the API key or the dashboard "secret hash",
so it has its own environment variable and must be confirmed with a Chapa test account before launch.
We accept only `x-chapa-signature`, which signs the message; `chapa-signature` is the same for every message. If the
signature turns out to be made differently, webhooks answer 401 and payments are still found by the job.
An unpaid transaction is a 404 when verified. Refunds use Chapa's own reference, saved when the payment is verified,
and `GET /v1/refund/<ref_id>/verify` tells how far they are. `ChapaProvider` is tested against these documented
answers only, not yet against Chapa itself.

## 7. Privacy and security

- Collected: name, phone, optional email, optional note.
- Private links are `/manage/<bookingId>.<version>.<HMAC>`, signed with a server secret. The link is not
  stored; it is rebuilt when a message is sent. Raising `manageTokenVersion` cancels old links, and is
  how the admin issues a new one after confirming the client's identity.
- The confirmation page needs a signed, http-only cookie set at booking (kept for one day), or the private link. With only
  the short reference it shows no details, not even whether the booking exists.
- Password reset tokens are stored hashed. Reset and verification emails are sent directly and never
  enter the message queue. Private pages send no referrer and are not indexed.
- Saving a phone number on an account gives the same response whether or not it was used before, and
  links nothing. Only an admin merge joins earlier guest bookings to an account.
- Registering with an email that already has an account shows the normal "check your email" page; only
  the address owner is told.
- Every admin function takes an `Admin`, which only `requireAdmin` can make, so one that was not checked does not
  compile. Actions and pages also start with `requireAdmin()`; a unit test looks for it. Other roles get a 404.
- A stylist sees the name, service, time and note of their own visits, but no phone number, email or payment.
- The audit log says which contact details of a client were changed, never what they were.
- Clients can be forgotten: name, phone, email, notes, emails and account are removed, also from merged records and
  from every visit; what was booked and paid stays without a name. An admin does this on request. It also happens by
  itself, `keepClientsMonths` after the last visit; while that setting is empty, nothing is deleted. It waits for a
  coming visit and for money that has to go back. Accounts that were never confirmed go after 7 days.
- Every protected request reads the user from the database, so deactivation takes effect at once.
- Rate limits cover sign-in, registration, reset, slot search, booking and guest links, plus a cap on
  upcoming bookings per phone number.

## 8. Where each part is built

| Phase | Includes |
| --- | --- |
| 2 | Design system, public pages, SEO, structured data |
| 3 | Slots, booking, holds, **private links** (create, open, cancel, reschedule, replace), guest and client matching |
| 4 | Mock and real Chapa providers, webhooks, late and double payments, **refunds** (policy, provider call, status check), email queue, reminders, scheduled jobs |
| 5 | Dashboards, **client merging** with audit log, **refund list and actions** for the admin, new private link for a client, salon balance payments, reports, upload storage |
| 6 | **Backups** of database and uploads off the server, **a tested restore**, privacy retention and anonymising, security review, deployment preparation |

A phase is not complete until its items in bold are built and tested.

## 9. Hosting and backups

- One Docker server runs the app, PostgreSQL, a reverse proxy with HTTPS, and the job scheduler. Nothing
  is deployed without the owner's approval.
- Uploads go through a `FileStorage` interface. The first version uses a disk volume; another provider
  can replace it without changing the features that use it. The folder is `UPLOAD_DIR`; it must survive a restart.
- An uploaded photo is made smaller in the browser, then decoded and stored as a new WebP picture under a random name,
  without hidden data such as the place. What does not decode as a photo is refused. `/api/media/[name]` serves it.
- The database and uploads are encrypted and copied off the server daily. A restore into a clean
  environment is tested before launch and then on a schedule.
- `deploy/compose.yaml` is the live setup and [`docs/deploy.md`](deploy.md) the guide. `deploy/rehearse.sh` starts it with
  invented data, makes a backup, destroys everything, restores it and compares every row; GitHub runs it on each push
  and every week. `deploy/check-backup.sh` opens a real backup without touching the live site.
- Backups are encrypted with [age](https://age-encryption.org) for a key that is not on the server, and copied with
  rclone, which can write to almost any storage. The admin sees a warning when the last good one is over 36 hours old.
- The review of 29 December 2026 is in [`docs/security-review.md`](security-review.md).
- The proxy must replace `X-Forwarded-For` (rate limits rely on it) and must not log private link URLs.
