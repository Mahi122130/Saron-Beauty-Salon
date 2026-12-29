# The free demo on Render

For showing the website to people. It is not the live website: that is in [deploy.md](deploy.md).

[`render.yaml`](../render.yaml) describes everything, so nothing has to be typed in:

1. Open <https://render.com/deploy?repo=https://github.com/Mahi122130/Saron-Beauty-Salon> and sign in with GitHub.
2. Give the blueprint any name and press the button that applies it. The first build takes about ten minutes.
3. The address is at the top of the page of the `saron-hair-salon` service.

To sign in to the admin, use `admin@example.com`. The password is `SEED_USER_PASSWORD` in the service, under Environment.

After that, every change on `main` that passes its checks is put on the demo by itself.

## What the free plan cannot do

- It sleeps after 15 quiet minutes. The next visitor waits about a minute.
- It sends no email. Nobody can confirm a new account or get a booking email, and the reminders are off.
- Photos uploaded in the admin are lost when it sleeps or is updated.
- The database stops 30 days after it was made. Make a new one then, or move to the live setup.

A line at the top of every page says that bookings are not real, and search engines are kept out. Do not enter the details
of real clients.
