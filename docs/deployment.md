# Hosting Sweety

Nothing is deployed, and none of these steps has been tried with a real account. They are for a client on AWS Amplify, the API on Render, the database on Neon and emails from Brevo.

```text
browser -> AWS Amplify (the built client) -> /api is passed on -> Render (Express) -> Neon (PostgreSQL)
                                                                        |
                                                                        +-> Brevo (emails, optional)
```

The browser must see **one address** for the pages and for `/api`. The login cookie is `SameSite=Lax` and the server refuses changes from other websites, so calling Render directly from the page would not work.

## What is known, and what is not

**Known from the code and its tests**

- `APP_URL` is needed only for old browsers, which send no `Sec-Fetch-Site`: behind a rewrite the server's `Host` is not the address of the page.
- The first request of a visit waits up to 90 seconds for a sleeping server. A request that changes data is never repeated.
- The Content-Security-Policy in `customHttp.yml` blocks nothing that the app does, tested with `vite preview` in Chromium.
- `db:setup` only adds, so it can run at every build.

**To check after deploying** (see [the checks](#6-checks-after-deploying))

- **Cookies through the Amplify rewrite.** No official AWS page says that `Cookie`, `Set-Cookie`, `Sec-Fetch-Site`, `Origin`, PUT and DELETE pass it. If they do not, use [plan B](#plan-b-the-client-on-render-too).
- **The 30 second limit.** Amplify is reported to give up after 30 seconds on a request that it passes on. This comes from [a reply in an issue](https://github.com/aws-amplify/amplify-backend/issues/1812), not from an official page. A free Render server needs about a minute to wake up.
- **`TRUST_PROXY`.** `4` is a guess from reports about Render's chain of proxies.
- That the header patterns of `customHttp.yml` and `nvm install 22` in `amplify.yml` work on Amplify.

## Before you start

- **Merge** what you want to host into the branch that Amplify and Render will build.
- **The demo account.** Its password is in the README, so on a public site everybody can use and change it. It is safest to make a new, empty Neon database for the public site and not to run `db:seed`. To offer a shared demo on purpose, run `db:seed` with `ALLOW_DEMO_SEED=true`.
- **Secrets** are typed into Render only. Never put them in a file of the repository.

## 1. Neon: the database

1. Create a project, and note its **region**.
2. Copy the **pooled** address, the one with `-pooler` in it.
3. End it with `?sslmode=verify-full`, so that the server checks who it talks to. Neon shows `sslmode=require`, which the `pg` package treats the same today but warns that this will change.

The free database sleeps after 5 minutes without use, and wakes in a moment. The server lets go of an unused connection after 1 minute, so it does not keep Neon awake.

## 2. Render: the server

New, **Web Service**, from this repository, on the **Free** plan.

| Setting | Value |
| --- | --- |
| Root Directory | `server` |
| Region | The one nearest to the Neon database. Almost every request asks the database, so this distance counts |
| Build Command | `npm ci && npm run db:setup` |
| Start Command | `npm start` |
| Health Check Path | `/api/health`. It does not touch the database, so Neon can sleep |
| Auto-Deploy | Off, until you want every push to go live |

Environment variables:

| Name | Value |
| --- | --- |
| `NODE_ENV` | `production` |
| `NODE_VERSION` | `22` |
| `DATABASE_URL` | The pooled Neon address |
| `JWT_SECRET` | A new long random text, not the one of your computer. The README shows how to make one |
| `APP_TIMEZONE` | `Asia/Kolkata` |
| `TRUST_PROXY` | `4`, then do checks 7 and 8 |
| `EMAIL_VERIFICATION` | `false` at first. `true` needs the 3 Brevo values below: read [the gap that stays](#6-checks-after-deploying) before you turn it on |
| `APP_URL` | Empty for now, see step 4 |
| `REMINDER_SECRET` | Only for [reminders](#reminders): a new long random text of at least 32 characters. Empty switches the address off |

Do not set `PORT`: Render sets it.

Open `https://YOUR-SERVICE.onrender.com/api/health` and expect `{"ok":true}`.

**If the build cannot reach the variables**, make the tables from your own computer and use `npm ci` as the Build Command:

1. In `server/.env`, note your own `DATABASE_URL`, and put the pooled Neon address in its place.
2. In `server`, run `npm run db:setup`. It prints `Tables are ready.`
3. Put your own `DATABASE_URL` back at once. With the Neon address left there, `npm run dev` and `npm run db:seed` work on the real database.

Do this again after an update that changes `server/db/schema.sql`.

**The owner (optional).** On your own computer, in `server`, run `npm run owner` and give it the Neon address and the `JWT_SECRET` of Render. After a new `JWT_SECRET`, run it again and choose a new phone.

## 3. AWS Amplify: the client

Open the AWS console, then Amplify, and choose **Amplify Hosting**, **not Amplify Gen 3**. AWS recommends Gen 3 for new apps, but it cannot pass `/api` on to another server for a plain React app. If the page talks about `amplify.jsonc` or Gen 3, it is the wrong product, and login could not work.

1. Connect the GitHub repository and the branch.
2. Say that it is a monorepo, with the root `client`. Amplify then reads [amplify.yml](../amplify.yml) and [customHttp.yml](../customHttp.yml) from the root of the repository.
3. After the first build, open **Hosting, Rewrites and redirects**, and add these two rules **in this order**, with the address of your Render service:

```json
[
  { "source": "/api/<*>", "target": "https://YOUR-SERVICE.onrender.com/api/<*>", "status": "200", "condition": null },
  { "source": "</^[^.]+$/>", "target": "/index.html", "status": "200", "condition": null }
]
```

The first passes `/api` on. The second sends every address without a dot to the app, so a reload of `/reports/monthly` works and a missing file is not answered with a page.

## 4. APP_URL

Put the Amplify address, such as `https://main.abc123.amplifyapp.com`, into `APP_URL` on Render, with nothing after it, and deploy again. With another address or your own domain, change it too.

## 5. Brevo: the emails (only with email codes)

On a public site, do this only after checks 7 and 8, and read "A gap that stays" below them.

1. Create a free account.
2. Under **Senders, Domains & Dedicated IPs**, add the address that sends the emails, and verify it. An own domain is safer than a free mail address.
3. Under **SMTP & API**, create an **API key** (not an SMTP key). Brevo shows it once.
4. On Render, set `EMAIL_VERIFICATION=true`, `BREVO_API_KEY`, `BREVO_SENDER_EMAIL` and `BREVO_SENDER_NAME`.
5. **Authorized addresses.** Brevo can refuse requests from an internet address that it does not know (Security, Authorized IPs). Render shows the outbound addresses of your service: add them there if Brevo answers 401.

Then register with an inbox of your own, enter the code, log out and use "Forgot password?". Errors of Brevo are in the logs of the Render service.

## 6. Checks after deploying

`A` is the Amplify address.

| # | Do | Expect | If not |
| --- | --- | --- | --- |
| 1 | Open `A/api/health` | `{"ok":true}` | A page instead: the order of the rules is wrong |
| 2 | Log in at `A`. In the developer tools, under Network, look at `login` | 200 and a `Set-Cookie` with HttpOnly, Secure and SameSite=Lax | 200 without `Set-Cookie`: Amplify removes it, use plan B. 403: check `APP_URL` |
| 3 | Reload the page | Still logged in | The cookie does not reach Render: plan B |
| 4 | Add, edit and delete a reading | All work | PUT or DELETE fails: plan B |
| 5 | With two accounts in two browsers, open the Dashboard several times | Each sees only their own readings, and the `/api` answers have `Cache-Control: no-store` | **Stop the site at once**: answers are being cached |
| 6 | On https://example.com, in the console: `fetch('A/api/auth/logout', { method: 'POST', mode: 'no-cors' })` | The Network tab shows 403, and you stay logged in at `A` | Do not use the site until this is understood |
| 7 | Try one wrong password at home and one with phone data, and read `X-RateLimit-Remaining` | 9 and 9 | 9 and 8: the two share a limit, raise `TRUST_PROXY` by 1 |
| 8 | At home: `curl -i -X POST A/api/auth/login -H "Content-Type: application/json" -H "X-Forwarded-For: 1.2.3.4" -d '{"email":"x@example.com","password":"wrong-password"}'` | The number goes on counting down | It jumps back to 9: lower `TRUST_PROXY` by 1 |
| 9 | Close everything for 20 minutes, then open `A` | "The server is waking up", then Login, within about a minute | Note the status of the `me` request |
| 10 | Open `A/reports/monthly` directly, and look at the headers of `A` | The page, with its Content-Security-Policy | Check the second rule, or `customHttp.yml` |

**A gap that stays:** the Render address is public. Someone who calls it directly has one proxy fewer, so with `TRUST_PROXY=4` a forged header escapes the limits for each internet address, both `LOGIN_LIMIT` and `REGISTER_LIMIT`:

- Guessing a password is then slowed only by bcrypt.
- With email codes on, anyone could use up the emails of the day (Brevo's free plan sends 300), and send one email each to many strangers.

Codes stay safe, because their attempts are counted in the database, and so does the number of emails to one address. So on a public site, keep `EMAIL_VERIFICATION=false` until `TRUST_PROXY` has been checked (checks 7 and 8). The checks do not close this gap for direct calls: turn email codes on only if you accept it, and watch the number of emails in Brevo.

## Reminders

Not tried: none of this was run on Render, with cron-job.org or with a real Brevo account. The facts about those services come from search results and their names for settings can differ.

The server has no timer for reminders, because a free Render server sleeps and the timer would stop. A clock outside calls `POST /api/jobs/reminders`. Without it, people still see their reminders when they open the app, but no email is sent.

1. On Render, set `REMINDER_SECRET`. For emails, also `EMAIL_VERIFICATION=true`, the 3 Brevo values and `APP_URL`, which the link that turns emails off needs.
2. At [cron-job.org](https://cron-job.org), make a job:

   | Setting | Value |
   | --- | --- |
   | URL | `https://YOUR-SERVICE.onrender.com/api/jobs/reminders`, directly at Render and not through Amplify |
   | Schedule | Every 30 minutes, at minutes 0 and 30 |
   | Request method (under Advanced) | `POST` |
   | Header (under Advanced) | `X-Reminder-Secret` with the value of `REMINDER_SECRET` |

3. Make a second job that is the same, at minutes 2 and 32. cron-job.org waits only 30 seconds, and a sleeping server needs about a minute: the first call may only wake it, and fails. The second one then does the work. Two calls are harmless, because nothing is sent twice. For the same reason, do not let cron-job.org switch a job off after failures.
4. Check: run the job by hand. A status of 200 with `{"reminders":0,"emails":{"sent":0,"failed":0}}` (or higher numbers) is right. 404 means that the secret or the method is wrong.

One run sends at most 30 emails, so with many people the later calls within 2 hours send the rest. A reminder older than 2 hours is not emailed.

A Render cron job would do the same from about $1 a month. A scheduled GitHub Actions workflow is free, but it can start late, and GitHub stops it after 60 days without activity in a public repository.

Each call wakes Render, and Neon for about 5 minutes. By an estimate, not measured, calls every 30 minutes use about half of Render's 750 free hours and about a third of Neon's free compute.

## The sleeping server

A free Render server sleeps after 15 minutes without a request. The first visit after that waits about a minute and says so. A save from a page that stayed open while the server fell asleep ends after 10 seconds with "The server took too long to answer": send it again.

Render's paid server does not sleep (from about $7 a month, check the price first). A service that calls the server every few minutes would use up almost all free hours. The [reminders](#reminders) call it every 30 minutes, so it is awake for part of each half hour.

## Plan B: the client on Render too

If cookies or methods do not pass Amplify, host the client as a free Render **Static Site** instead. Render's [documentation](https://render.com/docs/redirects-rewrites) offers rewrites to another service, and [says](https://render.com/articles/how-to-proxy-analytics-through-your-own-domain) that they pass cookies on. This was not tried either.

| Setting | Value |
| --- | --- |
| Root Directory | `client` |
| Build Command | `npm ci && npm run build` |
| Publish Directory | `dist` |
| Rewrite 1 | `/api/*` to `https://YOUR-SERVICE.onrender.com/api/*` |
| Rewrite 2 | `/*` to `/index.html` |
| Headers | Render does not read `customHttp.yml`: type the same headers into the settings of the site |

Set `APP_URL` to the address of the static site, and do all the checks again: the number for `TRUST_PROXY` can differ.

## Costs

As read on 25 December 2026. Check the price pages before you rely on them, and set a budget alarm on AWS.

| Service | Free | After that |
| --- | --- | --- |
| [Amplify Hosting](https://aws.amazon.com/amplify/amplifyhosting/) | For 12 months: 1,000 build minutes and 15 GB of traffic a month. A new AWS account can have [other rules](https://aws.amazon.com/free/free-tier-faqs/) | $0.01 a build minute, $0.15 a GB |
| [Render](https://render.com/docs/free) | 750 hours a month, and the server sleeps | From about $7 a month |
| [Neon](https://neon.com/docs/introduction/plans) | 1 GB and a monthly limit of compute hours | Pay for use |
| Brevo | 300 emails a day | A paid plan |

## How to go back

- **A bad version of the client:** in Amplify, open an earlier build and choose "Redeploy this version".
- **A bad version of the server:** in Render, deploy an earlier commit by hand.
- **The database:** `db:setup` only adds tables and columns, so nothing has to be undone for an earlier version.
- **After going back to an older server version**, also set a new `JWT_SECRET`: a version from before the password reset does not know that a reset ended a login, so such a login works again.
- **Everyone must log in again:** set a new `JWT_SECRET` on Render.
- **Take the site down:** delete the Amplify app and suspend the Render service. The data stays in Neon.
