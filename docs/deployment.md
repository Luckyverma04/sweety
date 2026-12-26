# Hosting Sweety

The live client is on `https://sweety.amplify.app` (AWS Amplify **Gen 3**) and the API is on `https://sweety-4394.onrender.com` (Render). Neon holds the database and Brevo sends the emails, if they are on.

There are two ways to connect the client and the API:

| | Two addresses (the live site) | One address |
| --- | --- | --- |
| The browser calls | Render directly | only the client's host, which passes `/api` on |
| Client on | Amplify Gen 3, or any static host | classic Amplify Hosting, or a Render Static Site |
| Set | `VITE_API_URL` and `FRONTEND_URL` | `APP_URL`; leave the other two empty |
| Login cookie | `SameSite=None; Secure; Partitioned` | `SameSite=Lax; Secure` |
| Works in Safari before 26.2 | **No** | Yes |

**Use one address if people must log in with Safari before 26.2** (on an iPhone or iPad every browser is Safari inside, so: iOS before 26.2), or with a browser set to block even partitioned cookies. With two addresses such a person reads "Your browser blocked the login cookie of this site" after the login. One address needs no change of the code.

```text
two addresses:  browser -> Amplify (the built client)
                browser -> Render (Express) -> Neon (PostgreSQL)

one address:    browser -> client host -> /api is passed on -> Render (Express) -> Neon
```

## The live site: two addresses

### Before you start

- **The addresses.** Copy the client's address from the browser's address bar and the API's from Render. Nothing may follow them: no path, no `*`.
- **`amplify.jsonc`** (in the root of the repository): its `name` must be the name of the app in the Amplify console. Change it if the app is not called `sweety`. The app's **Root directory** is `client`.

### 1. Render first

The new code must run on the server before the new client asks it.

1. Under Environment, add `FRONTEND_URL` = `https://sweety.amplify.app`
2. Set `TRUST_PROXY` to `3`, whatever it is now, then do checks 7 and 8 below, and repeat them after each change of it. `3` is a guess: one proxy fewer than behind a rewrite.
3. `NODE_ENV` stays `production`. `APP_URL` stays empty.
4. Deploy the new code.

Then this must answer `204` with `access-control-allow-origin: https://sweety.amplify.app`. The old code answers 200 without it:

```bash
curl -i -X OPTIONS https://sweety-4394.onrender.com/api/auth/login \
  -H "Origin: https://sweety.amplify.app" -H "Access-Control-Request-Method: POST"
```

### 2. Then Amplify

1. Under **Settings, Environment variables**, add `VITE_API_URL` = `https://sweety-4394.onrender.com` for the environment **production**. With AWS's command line, name that environment: it takes `preview` by default.
2. Build and deploy again. Vite reads `VITE_` variables **while it builds**, so saving the variable alone changes nothing.

A value that is not an address stops the build with a message that names `VITE_API_URL`.

Addresses of previews and of single deployments are other origins than `https://sweety.amplify.app`, so the login fails there. That is on purpose: only the address in `FRONTEND_URL` may use the server.

**Addresses such as `/login`.** `amplify.jsonc` has `spa_fallback`, so that Amplify answers them with the app. Open `https://sweety.amplify.app/login` and reload `/reports/monthly`. AWS says that the file belongs in the root of the repository, but not if it is read from there when Root directory is `client`. If these pages still answer 404, copy the file to `client/amplify.jsonc`, push and build again. An address with a dot in its last part still gives 404, which is right for a missing file.

Gen 3 builds with Node 24. `engines` in `client/package.json` allows it, but the app was built and tested here with Node 22 only.

`amplify.yml` and `customHttp.yml` are for classic Amplify Hosting. Gen 3 does not read them for this purpose.

### 3. Check

| # | Do | Expect |
| --- | --- | --- |
| 1 | Open `https://sweety.amplify.app/login`, and reload it | The Login page, not "Not Found" |
| 2 | Log in. In the developer tools, under Network, look at `login` | 200 from `onrender.com`, and a `Set-Cookie` with HttpOnly, Secure, SameSite=None and Partitioned |
| 3 | Reload the page | Still logged in |
| 4 | Register, enter the code, reset a password (with email codes on) | All work |
| 5 | Add, edit and delete a reading, open all three reports, save the CSV | All work |
| 6 | With two accounts in two browsers, open the Dashboard several times | Each sees only their own readings |
| 7 | Try one wrong password at home and one with phone data, and read `X-RateLimit-Remaining` | 9 and 9. With 9 and 8 the two share a limit: raise `TRUST_PROXY` by 1 |
| 8 | At home: `curl -i -X POST https://sweety-4394.onrender.com/api/auth/login -H "Content-Type: application/json" -H "X-Forwarded-For: 1.2.3.4" -d '{"email":"x@example.com","password":"wrong-password"}'` | The number goes on counting down. If it jumps back to 9, lower `TRUST_PROXY` by 1 |
| 9 | On https://example.com, in the console: `fetch('https://sweety-4394.onrender.com/api/auth/logout', { method: 'POST', credentials: 'include' })` | Blocked by CORS, status 403, and you stay logged in |
| 10 | Log out, and reload | The Login page |
| 11 | Open `/owner` and give the password and the code | The Control Center opens |
| 12 | Close everything for 20 minutes, then open the site | "The server is waking up", then Login |

**If the site only says "The server is waking up" and then "Cannot reach the server"** although `/api/health` answers: the browser gets no CORS headers. Compare `FRONTEND_URL` with the address bar, letter by letter.

**The same two messages after putting the Amplify address into `VITE_API_URL` by mistake.** The build cannot tell the two addresses apart, so it succeeds, and the site asks itself for `/api`. In the developer tools, under Network, `me` goes to `amplify.app` and not to `onrender.com`. Put the Render address there and deploy again.

### Why the cross-site cookie stays safe

- The cookie is HttpOnly: no script can read it. No token is in `localStorage`.
- It is **Partitioned**: the browser keeps it for the site of the page that the person is on. A page on another site that calls the API sends no cookie.
- A request that changes something is refused unless its `Origin` is exactly on `FRONTEND_URL` (or it comes from the API's own address). This also protects a browser that does not know Partitioned.
- Only those addresses get CORS headers, so no other page can read an answer.
- Logging out, a password reset and deleting the account end the login on the server, as before.

### Headers, and frames

Gen 3 cannot set headers of its own (AWS keeps an app that needs them on classic Amplify Hosting). Amplify itself sends HSTS and `nosniff`. The Content-Security-Policy is written into the page by the build, as a `<meta>` element, when `VITE_API_URL` is set: the policy of `customHttp.yml`, with the API added to `connect-src`.

A `<meta>` element cannot say `frame-ancestors`, so **another website can show the site in a frame**. In such a frame the cookie is partitioned by the other site, so nobody is logged in there and there is nothing to click on in a diary: the browser tests show this. What is left: a person could still be talked into logging in inside such a frame, and a browser that does not know Partitioned and allows third-party cookies would show them logged in. To forbid frames, host the client where headers can be set (see below).

`Referrer-Policy` and `Permissions-Policy` of `customHttp.yml` are not sent either.

### Back to before

Deploy the earlier builds in Amplify and Render. The old code does not work with two addresses, so this is only for a move to one address: there, remove `VITE_API_URL` and `FRONTEND_URL`, set `APP_URL`, and build again. Everyone logs in once more. No database change is involved.

### What is known, and what is not

- Tested in Chromium on two different sites, with a production build and `NODE_ENV=production`, with and without third-party cookies blocked (`e2e/playwright.sites.config.js`).
- **Not covered by the tests:** Firefox, Safari, real private windows, and the live Amplify and Render services.
- Safari has Partitioned cookies from 26.2 (also 18.4, taken out again in 18.5). This comes from WebKit's reports, not from a test here.

## Setting up the services

Before you start: merge what you want to host into the branch that the hosts build. `db:seed` adds a user whose password is in the public code, so give a public site a new, empty database and do not run `db:seed` there. It refuses a database on another computer unless `ALLOW_DEMO_SEED=true`. Secrets are typed into the hosts only, never into a file of the repository.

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
| `TRUST_PROXY` | With two addresses `3`, with one address `4`. Both are guesses: do checks 7 and 8 |
| `EMAIL_VERIFICATION` | `false` at first. `true` needs the 3 Brevo values below: read [the gap that stays](#checks-with-one-address) before you turn it on |
| `APP_URL` | Empty. Only for one address, see [One address](#one-address-for-the-pages-and-the-api) |
| `FRONTEND_URL` | With two addresses: the address of the client, see [the live site](#the-live-site-two-addresses). With one address: empty |
| `API_URL` | Only for [reminder](#reminders) emails. With two addresses: the Render address, such as `https://sweety-4394.onrender.com`. With one address: empty |
| `REMINDER_SECRET` | Only for [reminders](#reminders): a new long random text of at least 32 characters. Empty switches the address off |

Do not set `PORT`: Render sets it.

Open `https://YOUR-SERVICE.onrender.com/api/health` and expect `{"ok":true}`.

**If the build cannot reach the variables**, make the tables from your own computer and use `npm ci` as the Build Command:

1. In `server/.env`, note your own `DATABASE_URL`, and put the pooled Neon address in its place.
2. In `server`, run `npm run db:setup`. It prints `Tables are ready.`
3. Put your own `DATABASE_URL` back at once. With the Neon address left there, `npm run dev` and `npm run db:seed` work on the real database.

Do this again after an update that changes `server/db/schema.sql`.

**The owner (optional).** On your own computer, in `server`, run `npm run owner` and give it the Neon address and the `JWT_SECRET` of Render. After a new `JWT_SECRET`, run it again and choose a new phone.

## 3. Brevo: the emails (only with email codes)

On a public site, do this only after checks 7 and 8, and read "A gap that stays" below them.

1. Create a free account.
2. Under **Senders, Domains & Dedicated IPs**, add the address that sends the emails, and verify it. An own domain is safer than a free mail address.
3. Under **SMTP & API**, create an **API key** (not an SMTP key). Brevo shows it once.
4. On Render, set `EMAIL_VERIFICATION=true`, `BREVO_API_KEY`, `BREVO_SENDER_EMAIL` and `BREVO_SENDER_NAME`.
5. **Authorized addresses.** Brevo can refuse requests from an internet address that it does not know (Security, Authorized IPs). Render shows the outbound addresses of your service: add them there if Brevo answers 401.

Then register with an inbox of your own, enter the code, log out and use "Forgot password?". Errors of Brevo are in the logs of the Render service.

## One address for the pages and the API

Nothing to change in the code. Leave `VITE_API_URL` and `FRONTEND_URL` empty, and set `APP_URL` on Render to the client's address: old browsers need it, because behind a rewrite the server's `Host` is not the address of the page.

**Gen 3 cannot do this:** its `routes` do not pass a request on to another server. So use classic Amplify Hosting or a Render Static Site.

### (a) Classic Amplify Hosting

In the AWS console choose **Amplify Hosting**, not Gen 3, and connect the repository with the root `client`. It reads `amplify.yml` and `customHttp.yml`. Under **Hosting, Rewrites and redirects** add these two rules, in this order:

```json
[
  { "source": "/api/<*>", "target": "https://sweety-4394.onrender.com/api/<*>", "status": "200", "condition": null },
  { "source": "</^[^.]+$/>", "target": "/index.html", "status": "200", "condition": null }
]
```

`customHttp.yml` sends `connect-src 'self'`, which is right here. **If you use classic Amplify with two addresses instead**, that header blocks the API: write `connect-src 'self' https://sweety-4394.onrender.com` in `customHttp.yml`.

No official AWS page says that `Cookie`, `Set-Cookie`, `Sec-Fetch-Site`, `Origin`, PUT and DELETE pass the rewrite, and Amplify is reported to give up after 30 seconds ([an issue](https://github.com/aws-amplify/amplify-backend/issues/1812)), while a sleeping free Render server needs about a minute. The checks below find out. If it fails, use (b).

### (b) Render Static Site (free)

Render's [documentation](https://render.com/docs/redirects-rewrites) offers rewrites to another service, and [says](https://render.com/articles/how-to-proxy-analytics-through-your-own-domain) that they pass cookies on. This was not tried.

| Setting | Value |
| --- | --- |
| Root Directory | `client` |
| Build Command | `npm ci && npm run build` |
| Publish Directory | `dist` |
| Rewrite 1 | `/api/*` to `https://sweety-4394.onrender.com/api/*` |
| Rewrite 2 | `/*` to `/index.html` |
| Headers | Render does not read `customHttp.yml`: type the same headers into the settings of the site |

Then set `APP_URL` to the address of the static site. The number for `TRUST_PROXY` can differ: do checks 7 and 8.

### Checks with one address

`A` is the address of the client.

| # | Do | Expect | If not |
| --- | --- | --- | --- |
| 1 | Open `A/api/health` | `{"ok":true}` | A page instead: the order of the rules is wrong |
| 2 | Log in at `A`. In the developer tools, under Network, look at `login` | 200 and a `Set-Cookie` with HttpOnly, Secure and SameSite=Lax | 200 without `Set-Cookie`: Amplify removes it, use the Render Static Site. 403: check `APP_URL` |
| 3 | Reload the page | Still logged in | The cookie does not reach Render: the Render Static Site |
| 4 | Add, edit and delete a reading | All work | PUT or DELETE fails: the Render Static Site |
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

1. On Render, set `REMINDER_SECRET`. For emails, also `EMAIL_VERIFICATION=true`, the 3 Brevo values and an address for the link that turns emails off:
   - With two addresses (Amplify and Render), set `API_URL` to the Render address. The page behind the link is made by the server, and Amplify has no such page. Keep `APP_URL` empty and `FRONTEND_URL` as it is. The server does not start without `API_URL` here.
   - With one address, `APP_URL` is enough.
2. At [cron-job.org](https://cron-job.org), make a job:

   | Setting | Value |
   | --- | --- |
   | URL | `https://YOUR-SERVICE.onrender.com/api/jobs/reminders`, directly at Render and not through Amplify |
   | Schedule | Every 30 minutes, at minutes 0 and 30 |
   | Request method (under Advanced) | `POST` |
   | Header (under Advanced) | `X-Reminder-Secret` with the value of `REMINDER_SECRET` |

3. Make a second job that is the same, at minutes 2 and 32. cron-job.org waits only 30 seconds, and a sleeping server needs about a minute: the first call may only wake it, and fails. The second one then does the work. Two calls are harmless, because nothing is sent twice. For the same reason, do not let cron-job.org switch a job off after failures.
4. Check: run the job by hand. A status of 200 with `{"reminders":0,"emails":{"sent":0,"failed":0}}` (or higher numbers) is right. 404 means that the secret or the method is wrong.
5. One real test, with your own inbox. It needs email codes on, and an account whose address a code has confirmed (a new one, or through "Forgot password?"). Not the owner's account.
   1. In Settings, turn on "Remind me", keep one slot that has no reading today, set it to the next half hour, turn on "Also send an email" and save.
   2. Wait for that time and the job that follows it. The email should arrive within a few minutes.
   3. Open its link. With two addresses it starts with the Render address. Press "Turn off reminder emails": the page says that they are off, and Settings shows the same after a reload.
   4. To try again on the same day, take another slot: each gets one reminder a day.

One run sends at most 30 emails, so with many people the later calls within 2 hours send the rest. A reminder older than 2 hours is not emailed.

A Render cron job would do the same from about $1 a month. A scheduled GitHub Actions workflow is free, but it can start late, and GitHub stops it after 60 days without activity in a public repository.

Each call wakes Render, and Neon for about 5 minutes. By an estimate, not measured, calls every 30 minutes use about half of Render's 750 free hours and about a third of Neon's free compute.

## The sleeping server

A free Render server sleeps after 15 minutes without a request. The first visit after that waits about a minute and says so. A save from a page that stayed open while the server fell asleep ends after 10 seconds with "The server took too long to answer": send it again.

Render's paid server does not sleep (from about $7 a month, check the price first). A service that calls the server every few minutes would use up almost all free hours. The [reminders](#reminders) call it every 30 minutes, so it is awake for part of each half hour.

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
