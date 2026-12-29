# Running the website on a server

For the person who looks after the server. Nothing here has been done yet, and each step that costs money or opens the
website needs the owner's yes first. [LAUNCH_CHECKLIST.md](../LAUNCH_CHECKLIST.md) lists what else must be ready.

## What runs

One Linux server with Docker runs everything in [`deploy/compose.yaml`](../deploy/compose.yaml):

| Part | Job |
| --- | --- |
| `proxy` | Caddy. HTTPS with free certificates that renew themselves. The only part that visitors reach |
| `app` | The website |
| `jobs` | Every minute: emails, payments, refunds, expired holds, deleting old personal details |
| `migrate` | Runs once at each start and updates the database |
| `db` | PostgreSQL. It has no way to or from the internet |
| `backup` | Every night at 2:00 in Addis Ababa: one encrypted file, here and at another place |

## Before the first start

You need:

- A server with Docker, 2 GB of memory or more and 20 GB of disk. Allow only ports 22, 80 and 443 through its firewall,
  allow SSH with keys only, and switch on automatic security updates.
- The domain name, pointing to the server (an A record, and an AAAA record only if IPv6 works all the way).
- An account for sending email. Set the SPF, DKIM and DMARC records it gives you, or emails land in spam.
- A place for backups that is **not** this server and has its own password.

**1. Make the backup key on your own computer, not on the server.** With [age](https://age-encryption.org) installed:

```sh
age-keygen -o saron-backup-key.txt
```

The file holds the private key. It is the only thing that opens a backup. Keep two copies in safe places, such as a
password manager and a USB stick in a drawer. If both are lost, every backup is useless. The line `# public key: age1...`
goes into the settings below.

**2. On the server, get the code and fill in the settings:**

```sh
git clone https://github.com/Mahi122130/Saron-Beauty-Salon.git saron && cd saron/deploy
cp .env.example .env && cp backup.env.example backup.env && chmod 600 .env backup.env
```

Keep a copy of `.env` in the password manager too. The backups do not contain it, and without the same
`BETTER_AUTH_SECRET` every private link that clients already have stops working.

## First start

In the `deploy` folder:

```sh
docker compose up -d --build --wait
docker compose run --rm migrate npm run admin:create
```

The second command asks for the owner's email, name and password. Then check:

- `https://your-domain` opens, and `http://` leads to it.
- Sign in, book a visit for yourself with your own email address, and see that the email arrives.
- `docker compose logs jobs` shows a line with `200` every minute.
- `docker compose logs backup` says `backup made`, and the file is at the other place.
- **Practise a restore with that file now** (see below), before there is anything to lose.

If the server has IPv6, check that visitors are told apart: open the website through IPv6 and through IPv4, then run
`docker compose exec db psql -U saron -c 'SELECT count(*) FROM "RateLimit"'` after each. If the number does not grow,
Docker is hiding the addresses. Remove the AAAA record until that is solved, or all visitors share one limit.

## Updating

```sh
docker compose exec backup backup.sh
git pull
docker compose up -d --build --wait
```

The website is away for some seconds. If the new version does not work, go back with `git checkout <old version>` and
the last command again. A version that changed the database (a new folder in `prisma/migrations`) may not work with the
old code: then restore the backup you just made.

Every month, also fetch new versions of the database, proxy and system packages:

```sh
docker compose build --pull --no-cache && docker compose pull --ignore-buildable && docker compose up -d --wait
```

PostgreSQL stays on version 18 this way. Going to 19 needs a backup and a restore.

## Backups

- Each file holds the database and all photos of one moment. It is encrypted on the server with the public key.
- Files are kept for 30 days in both places. The Privacy page promises this, so change both together.
- The time of the last good backup is stored. When it is more than 36 hours old, the admin sees a warning at the top of
  the calendar. A backup that did not reach the other place does not count.
- `docker compose exec backup backup.sh` makes one now. `docker compose exec backup ls -l /backups` lists them.

### Practise: every three months

On any computer with Docker and this project. It opens a real backup in a database of its own, shows what is inside and
removes everything again. The live website is not touched.

```sh
bash deploy/check-backup.sh saron-20270101T230000Z.tar.age saron-backup-key.txt
```

`bash deploy/rehearse.sh` practises the whole disaster with invented data. GitHub runs it every week.

### Restoring a backup

For a lost or broken server. A restore refuses to touch a database or photo folder that is not empty.

1. On a new server, follow "Before the first start", step 2, with the **same** `.env` and `backup.env` as before.
2. If this is the old server, stop everything and move the broken data aside. Copy it first, if you can: once the
   volumes are removed, what was in them is gone.
   ```sh
   docker compose down
   docker volume rm saron-live_database saron-live_uploads
   ```
3. Restore, with the private key from your own computer. It is not stored on the server:
   ```sh
   docker compose build
   docker compose run --rm -T restore saron-20270101T230000Z.tar.age < saron-backup-key.txt
   docker compose up -d --wait
   ```
   Delete the key file from the server if you copied it there.
4. Look at the calendar. What happened after the backup is missing: visits booked, moved or cancelled, and payments.
   Compare with the emails and the payment company, and call the clients.
5. Delete again the personal details of everyone who asked for it after the backup was made. Keep a list of those
   requests (only the date and the address of the client's page) outside the website for this.

## When something is wrong

| What you see | Where to look |
| --- | --- |
| The website does not open | `docker compose ps`, then `docker compose logs --tail 50 app proxy` |
| It does not start after a change of settings | `docker compose logs app`: it names the setting that is wrong, never its value |
| Emails do not arrive | `docker compose logs --tail 50 app` for `message.send`; the visit's page in the admin shows each email |
| No backup | `docker compose logs --tail 50 backup` |

Let a free uptime service open `https://your-domain/api/health` every few minutes and email you when it fails.

If a secret may have leaked, make a new one in `.env` and run `docker compose up -d --wait`. A new `BETTER_AUTH_SECRET`
signs everyone out and ends every private link. `DATABASE_PASSWORD` must also be changed in the database first:
`docker compose exec db psql -U saron -c '\password saron'`.
