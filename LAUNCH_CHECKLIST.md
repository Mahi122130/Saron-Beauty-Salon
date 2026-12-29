# Launch checklist

For the owner of Saron Hair Salon. Every item below is sample information or an open decision. Confirm
or replace each one before the site goes live.

## Salon details (samples)

- [ ] Phone number: +251 900 000 000
- [ ] WhatsApp number: +251 900 000 000

The live site hides itself from search engines until both numbers are replaced.

- [ ] Opening hours: Monday to Saturday 8:30 AM to 7:30 PM, Sunday 10:00 AM to 5:00 PM
- [ ] Address wording: "Legetafo, around Abakirose, Ethiopia"
- [ ] Map location: enter the exact position under Admin, Settings. Until then the map link only searches for
      "Abakirose, Legetafo"
- [ ] Contact email: not set yet
- [ ] Salon name in Amharic (ሳሮን የፀጉር ሳሎን) and Afaan Oromo (Saaloonii Rifeensaa Saaroon)
- [ ] "About" text, and the three points under it ("Easy to plan")
- [ ] Salon closures and holidays: none are entered yet

## Services (sample prices and durations)

| Confirm | Service | Price | Duration |
| --- | --- | --- | --- |
| [ ] | Wash and blow-dry | 500 ETB | 45 min |
| [ ] | Haircut and styling | 600 ETB | 60 min |
| [ ] | Braids | 1,500 ETB | 180 min |
| [ ] | Hair colouring | 2,500 ETB | 120 min |
| [ ] | Hair treatment | 1,200 ETB | 60 min |
| [ ] | Bridal styling | 6,000 ETB | 180 min |

- [ ] Service descriptions
- [ ] Service in the small card at the top of Home (sample choice): braids

## Stylists

- [ ] The names Alem, Nardos, Makeda and Swenet came from the owner. Confirm how each is written in Amharic
- [ ] A photo and a few words about each stylist, with their consent (until then: an initial and one plain line)
- [ ] Which services each stylist offers (samples)
- [ ] A sign-in for each stylist, made under Admin, Stylists, with their own email address
- [ ] Each stylist's working hours (samples: the same as the salon's opening hours)

## Photos (stock placeholders)

- [ ] Replace the 16 stock photos with the salon's own, with written consent from anyone recognisable. They are on
      Home, Services, Gallery and About. Photos of services, stylists and
      the gallery are changed in the admin; the others are in `src/content/photos.ts`. Sources are in `PHOTO_CREDITS.md`. The first one to replace is
      `interior.jpg` on About, which shows another salon. The footer no longer says
      that the photos are stock pictures, so replace them before launch. Keep the note in the terms until every one is gone.

## Booking rules (samples)

- [ ] Start times every 15 minutes
- [ ] Book at least 2 hours ahead
- [ ] Book up to 60 days ahead
- [ ] Clients can change or cancel until 4 hours before
- [ ] One phone number can have at most 5 coming visits booked online (`src/server/booking/create.ts`)
- [ ] A visit waiting for a deposit is held for 10 minutes (same file)

## Deposits (samples, switched off)

- [ ] Deposit of 20% of the price
- [ ] Refunded if the client cancels before the 4-hour limit
- [ ] Not refunded if the client cancels later than that
- [ ] Not refunded if the client does not come
- [ ] Always refunded if the salon cancels (fixed rule)
- [ ] Clients may choose between a deposit and paying everything at the salon. Decide whether a deposit should be required

Before deposits are switched on, with a Chapa test account:

- [ ] Pay, let a payment fail, and pay after the 10 minutes are over
- [ ] Webhooks arrive and are accepted (address: `/api/webhooks/chapa`)
- [ ] A refund is made, and its result appears on the website

## Messages (samples)

- [ ] A reminder goes out 24 hours before the visit (`src/server/messages/queue.ts`)
- [ ] The salon's email address in the settings. Without it nobody is told by email that a deposit must be returned
- [ ] Wording of the booking emails, in all three languages

## Privacy and Terms (drafts)

Both pages say at the top that they are drafts. Remove that notice only after the review.

- [ ] The owner has reviewed both pages
- [ ] A local legal adviser has reviewed both pages, including Ethiopian data protection rules, the law and the
      court that apply
- [ ] Privacy: how long clients' details are kept. Enter the months under Admin, Settings; the Privacy page then shows
      them. Until then nothing is deleted by itself. Ask the legal adviser how long payments must be kept
- [ ] Privacy: names of the hosting and email companies
- [ ] Terms: how long a visit is held for someone who is late (not decided)
- [ ] Terms: the price paid is the one shown when booking, and long or thick hair may take longer
- [ ] Both pages again: online booking was added to them on 28 December 2026
- [ ] Both pages again: an optional email address was added on 29 December 2026
- [ ] Both pages again: what admins and stylists see, and the salon's own notes about clients, were added to Privacy on
      29 December 2026
- [ ] Privacy says that backups hold deleted details for up to 30 days longer (`BACKUP_KEEP_DAYS` in `deploy/backup.env`)
- [ ] Both pages again, when deposits open. They then show other texts about payment, and name Chapa

## Languages

- [ ] A native Amharic speaker has reviewed the interface text, all public pages, service text and emails
- [ ] A native Afaan Oromo speaker has reviewed the interface text, all public pages, service text and emails

Interface text is in `messages/am.json` and `messages/om.json`. Record who reviewed each section in
`messages/review-status.json`. Service, profile, gallery and address texts have a box in the admin that says a native speaker has approved them.
Tick it only when that is true.

## Accounts and services needed

- [ ] Domain name
- [ ] Server for the website, and a person who looks after it ([docs/deploy.md](docs/deploy.md))
- [ ] A place for backups, apart from the server
- [ ] Email sending service and sender address (sample: no-reply@example.com)
- [ ] Chapa merchant account, if deposits are wanted. Ask Chapa which secret signs webhooks: the API key
      or the "secret hash". Their documentation is not clear.
- [ ] SMS provider, if text messages are wanted

## Safety checks on the live site

- [ ] The salon has its own admin account (`npm run admin:create`), and has practised booking, moving, cancelling and
      recording a payment in the admin
- [ ] Somebody looks at the admin every day. New bookings are not announced to the salon by email
- [ ] The private backup key is kept in two safe places, and not on the server
- [ ] A backup has reached the other place, and a restore has been practised with it (`deploy/check-backup.sh`)
- [ ] Every three months: practise a restore again
- [ ] Something outside watches `/api/health` and sends an email when the website is down
- [ ] Every admin uses a long password that is used nowhere else
- [ ] `APP_ENV=live`, with its own database and its own new secrets
- [ ] `PAYMENT_MODE=disabled` until Chapa is ready
- [ ] `npm run jobs` runs beside the website and starts again by itself after a restart
- [ ] No sample accounts (`admin@example.com`, `alem@example.com`, `client@example.com`)
