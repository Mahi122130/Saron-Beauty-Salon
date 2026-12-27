# Saron Hair Salon

Website and online booking in English, Amharic and Afaan Oromo.

**Status:** Phase 1 of 6 is built, and Phase 2 is in progress: the design system and Home page are ready. The
other public pages, booking, payments and the dashboards come later.

## Set up

You need Node.js 24.11 or later and Docker.

```sh
npm install
docker compose up -d --wait
cp .env.example .env
```

In `.env`, fill in `BETTER_AUTH_SECRET` (the file shows how to create one) and `SEED_USER_PASSWORD` (at
least 10 characters). Then:

```sh
npm run db:deploy
npm run db:seed
npm run dev
```

- Website: http://localhost:3100
- Emails sent by the website: http://localhost:18025

Sample accounts, all with your `SEED_USER_PASSWORD`: `admin@example.com`, `hanna@example.com` (stylist)
and `client@example.com`.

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
src/server: accounts, content, email, rate limits
   |                              |
PostgreSQL                        SMTP server
```

- [Architecture](docs/architecture.md): design, database rules, page map, payments, security
- [Database schema](prisma/schema.prisma)
- [Launch checklist](LAUNCH_CHECKLIST.md): sample data and decisions to confirm
- [Project rules](CLAUDE.md)
