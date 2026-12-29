# Saron Hair Salon: project rules

Website and online booking for a real salon in Legetafo, around Abakirose, Ethiopia.
Design reference: `docs/architecture.md`. Read it before changing the schema, booking or payments.

## Hard rules
- **Never deploy, buy anything, or use a paid service without asking the owner.**
- Work in the phases below. At the end of each: run all checks, fix every failure, check key pages at
  mobile (360, 390 px) and desktop (1440 px), commit, summarise, then **wait for approval**.
- No TODOs and no fake functionality. The only permitted fake is the mock payment provider.
- Never invent reviews, awards, client counts or other claims about the salon.
- All mock business data lives in `prisma/seed-data.ts`, is editable in the admin, and is listed in
  `LAUNCH_CHECKLIST.md`. Add to the checklist in the same commit that adds a mock value.
- Never collect card or mobile money details. Never commit secrets; keep `.env.example` complete.

## Phases
1. Setup, database, authentication, languages
2. Design system and public pages
3. Booking engine, including private links
4. Mock payments, refunds and notifications
5. Dashboards, including client merging and refund handling
6. Testing, security review, backups with a tested restore, deployment preparation

## Stack
Next.js App Router, TypeScript strict, Tailwind CSS 4, next-intl, PostgreSQL + Prisma, Better Auth, Zod,
Vitest, Playwright, GitHub Actions, Docker Compose. Package manager: npm.
Pinned below the newest major on purpose (reasons in `docs/architecture.md`, section 2):
Prisma 7.x (`prisma` and `@prisma/client` on the same version), TypeScript 6.0.x, ESLint 9.x.

## Commands
The app runs on port 3100, PostgreSQL on 5433, and the mail catcher inbox is http://localhost:18025.

| Command | Purpose |
| --- | --- |
| `docker compose up -d` | Local PostgreSQL and mail catcher |
| `npm run dev` | Development server |
| `npm run db:migrate` / `npm run db:seed` | Apply migrations / load seed data |
| `npm run lint`, `npm run typecheck`, `npm run i18n:check` | Static checks |
| `npm test` | Unit and integration tests (Vitest) |
| `npm run admin:create` | Create the first admin account |
| `npm run jobs` | Every minute: messages, payments, refunds, expired holds. Runs beside the website |
| `npm run e2e` | Browser tests (Playwright); run `npm run build` first |
| `npm run build` | Production build |
| `npm run check` | Static checks and Vitest, in parallel |
| `bash deploy/rehearse.sh` | Live setup, backup, loss and restore, with invented data (Docker) |

## Languages
- `en`, `am`, `om`; the URL always carries the locale. Use next-intl navigation helpers, not `next/link`.
- No hardcoded interface text, including errors, emails, metadata, alt text and aria labels.
- Every key exists in all three `messages/*.json`; `i18n:check` fails CI otherwise.
- Amharic and Afaan Oromo text stays marked for native-speaker review until a person has reviewed it.
  Never mark it reviewed yourself.
- Let text wrap. No fixed widths or heights on elements that contain text.

## Design
- Soft, feminine, modern and premium. Original work, never a copy of an existing site.
- Tokens are in `src/app/globals.css`: white and blush backgrounds, rose tint, petal pink header, plum for buttons and links, deep
  plum for text and the footer. No beige, brown or gold. Sections alternate white, blush and rose, with one deep
  plum section, and the booking band (`booking-band.tsx`) that joins the footer on public pages. Every text and background pair is listed in `tests/unit/contrast.test.ts` and passes WCAG AA.
- Prata for headings, Instrument Sans for the rest, matching Noto Ethiopic for Amharic. Body text is at least
  16px and small labels at least 14px.
- Arched photo frames (`.arch`) are the signature: at most three on a page. Pill buttons, softly rounded cards,
  very light shadows, fades on photos only. About, Home and Contact have pink card shadows and drawn flowers (`flowers.tsx`); movement
  there follows scrolling or hover, and text never fades. No zigzag or braid lines.
- Touch targets are at least 44px. Design for 360 and 390px first, then 768 and 1440px.
- Stylists without a real photo get initials, never a stock photo of a person.
- Amharic and Afaan Oromo have their own type sizes there. Do not set font sizes for headings elsewhere.
- Photos come from `src/content/photos.ts` and `PHOTO_CREDITS.md`. Terms says that stock
  photos do not show the salon, its work, team or clients; the owner had this removed from the footer.
- Visitors can choose pink (the default), purple, green or blue (`src/lib/colour.ts`, blocks in `globals.css`). Use the colour
  tokens everywhere, drawings included, never a fixed colour.
- Search engines are let in only by `isIndexable` (`src/server/indexing.ts`): the live site, with real phone numbers.
- Privacy and Terms stay marked as drafts until the owner and a local legal adviser have approved them.

## Time and money
- Store instants as `timestamptz` (UTC). Convert for display only, in `Africa/Addis_Ababa`.
- `am` and `om` show the Gregorian date and AM/PM time plus the labelled Ethiopian date and local time.
- Money is an integer in santim (1 ETB = 100). Amounts are calculated on the server only.

## Booking
- The database exclusion constraint is the final guard against double booking. Never remove or bypass it.
- All booking writes go through `src/server/booking/`, inside a transaction.
- Save contact details, service names, price, duration and refund terms on the booking.
- Lock stylists in ID order. For "any available", try the next stylist when one is taken.
- A guest booking never changes or reveals an existing client. Phone numbers are not unique; never tell
  anyone that a phone or email was used before.
- Cancelling or rescheduling cancels queued reminders in the same transaction. Recheck before sending.

## Payments
- Code uses the `PaymentProvider` interface, never a concrete provider.
- `PAYMENT_MODE` is `disabled` (default), `mock` or `chapa`. Live must start and work with `disabled`.
- Mock runs only in development, test and demo. Missing or unknown `APP_ENV` means `live`.
- Money for a cancelled booking, or paid twice, becomes `REFUND_DUE`. Never drop or hide it.
- A webhook only triggers server-side verification; its body never confirms a payment by itself.
- Payment handling is idempotent: a repeated webhook changes nothing.

## Tests
- Do not hide an intermittent browser failure with retries or longer timeouts. Traces are kept per run in
  `test-results/`; use them to find the cause.

## Security
- Validate every server input with Zod: actions, route handlers, params, search params, webhooks.
- Check role and record ownership in the server function itself, not only in the page or proxy.
- Stylists see only their own schedule. Admin changes write to the audit log.
- Never store raw manage or reset tokens in the database, message payloads or logs. Manage links are
  rebuilt from an HMAC of booking ID and version.
- Never show booking details to someone who has only the short reference.
- Keep phone numbers and emails out of logs.
- A new column or table with personal data must also be emptied in `src/server/privacy.ts`.

## Conventions
- Server Components by default; `"use client"` only where interaction needs it.
- `src/server/` is server-only. Pure logic (slots, calendar, phone) has no I/O and has unit tests.
- Change the schema only through a migration. Never edit a migration that has been committed.
- Accessibility target is WCAG 2.2 AA; respect reduced motion.
- Commits: imperative subject, one logical change. **Never add a Claude co-author or attribution line.**
