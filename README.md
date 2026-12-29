# Saron Hair Salon

Website and online booking for a hair salon in Legetafo, Ethiopia, in English, Amharic and Afaan Oromo.

**[Open the demo](https://saron-hair-salon.onrender.com)**. It runs on a free plan, so the first visit can take about a minute while it wakes
up. Bookings made there are not real.

![The Home page: the salon's name behind a smiling woman with curly hair, and a button to book](docs/screenshots/readme/home.webp)

## What it does

- **Online booking** in four steps, without an account. Visitors choose a service, a stylist or anyone, and a free time.
  The database itself makes a double booking impossible.
- **A private link** for each visit, to move or cancel it.
- **Three languages**, with Ethiopian dates and local time beside the usual ones in Amharic and Afaan Oromo.
- **Four site colours.** The website remembers what each visitor chose.
- **Opening hours that are always right.** The drawn shop opens its door when the salon opens, and closes it on time.
- **Dashboards** for the salon and its stylists: calendar, clients, services, prices, hours, photos, payments and reports.
- **Booking emails and reminders**, and deposits through Chapa. Both are built; deposits are switched off.

## Screenshots

The photos are stock pictures until the salon has its own. They do not show the salon, its team or its clients.

| Services | Stylists |
| --- | --- |
| ![The Services page with photos of each service](docs/screenshots/readme/services.webp) | ![The Stylists page with a round picture for each stylist](docs/screenshots/readme/stylists.webp) |
| **Choosing a time** | **Gallery** |
| ![The booking page with days and free times](docs/screenshots/readme/booking.webp) | ![The Gallery page with a wall of hairstyles](docs/screenshots/readme/gallery.webp) |
| **About** | **Contact** |
| ![The About page with two arched photos](docs/screenshots/readme/about.webp) | ![The Contact page with questions to ask on WhatsApp](docs/screenshots/readme/contact.webp) |
| **Visit us** | **Footer** |
| ![A drawing of the shop, and the opening hours as seven circles](docs/screenshots/readme/visit.webp) | ![The footer with services, contact details and opening hours](docs/screenshots/readme/footer.webp) |

### On a phone

![Four phone screens: Home in English and Amharic, Stylists in Afaan Oromo, and the menu](docs/screenshots/readme/phones.webp)

### The four colours

![Home in pink, purple, green and blue](docs/screenshots/readme/colours.webp)

## Built with

Next.js, TypeScript, Tailwind CSS, PostgreSQL with Prisma, Better Auth and next-intl. Tested with Vitest and Playwright, on every
change, by GitHub Actions. One Next.js app holds both the pages that visitors see and the server behind them.

## Status

Everything is built, and a [free demo](docs/demo.md) is online. The real website is not live yet:
[LAUNCH_CHECKLIST.md](LAUNCH_CHECKLIST.md) lists what is still needed, such as the salon's phone number and photos.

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

Sample accounts, all with your `SEED_USER_PASSWORD`: `admin@example.com`, `alem@example.com` (stylist)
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
bash deploy/rehearse.sh            # live setup, backup and restore, with Docker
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
- [The free demo](docs/demo.md)
- [Running it on a server](docs/deploy.md): first start, updates, backups, restoring
- [Security review](docs/security-review.md)
- [Launch checklist](LAUNCH_CHECKLIST.md): sample data and decisions to confirm
- [Project rules](CLAUDE.md)
