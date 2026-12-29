# Saron Hair Salon

Website and online booking in English, Amharic and Afaan Oromo.

**Status:** Phases 1 to 5 of 6 are built: accounts, the public pages, online booking with private links, deposits
with test payments, booking emails, and the dashboards for the salon and its stylists. Backups, the security review and
the preparation for a server come next, so it must not go live yet.

## Set up

You need Node.js 24.11 or later and Docker.

```sh
npm install
docker compose up -d --wait
cp .env.example .env
```

In `.env`, fill in `BETTER_AUTH_SECRET` and `JOB_SECRET` (the file shows how to create them) and `SEED_USER_PASSWORD` (at
least 10 characters). Then:

```sh
npm run db:deploy
npm run db:seed
npm run dev
```

- Website: http://localhost:3100
- Emails sent by the website: http://localhost:18025

Booking emails, reminders and the release of unpaid times need a second window that stays open:

```sh
npm run jobs
```

### Try a deposit

Set `PAYMENT_MODE=mock` in `.env`, restart the website, sign in as the admin and tick "Offer a deposit" under Settings.
The payment step then opens a test page where no money moves. This never works on the live site.

Sample accounts, all with your `SEED_USER_PASSWORD`: `admin@example.com`, `hanna@example.com` (stylist)
and `client@example.com`.

## For the salon and its stylists

Sign in at http://localhost:3100/en/sign-in. Admins come to the calendar, with everything else in the menu beside it:
bookings, payments and refunds, clients, services, stylists, hours, time off, photos, reports, settings and a history of
changes. Stylists see only their own schedule. An admin makes a stylist's sign-in on the page of that stylist.

Photos added in the admin are kept in the folder `UPLOAD_DIR` (`./uploads`).

## Check your changes

```sh
npm run check                      # translations, lint, types, unit and database tests
npx playwright install chromium    # once
npm run build && npm run e2e       # browser tests
```

The tests use the separate databases `saron_test` and `saron_e2e`, and erase them on each run.

## How it fits together

```
Browser (/en, /am, /om)
   |
Next.js app: pages, server actions, sign-in
   |
src/server: booking, payments, messages, accounts, content, admin, media
   |                              |
PostgreSQL                        SMTP server
```

- [Architecture](docs/architecture.md): design, database rules, page map, payments, security
- [Database schema](prisma/schema.prisma)
- [Launch checklist](LAUNCH_CHECKLIST.md): sample data and decisions to confirm
- [Project rules](CLAUDE.md)
