# Sweety

Sweety is a blood glucose diary for people with diabetes. You record up to 4 readings a day and see daily, month-to-date and monthly reports. It is a take-home assignment, built with React, Express and PostgreSQL.

![The Dashboard with the week, the four readings of today and a chart of 14 days](docs/screenshots/dashboard.png)

## What you can do

- Register, log in and log out.
- With emails turned on: confirm a new account with a 6-digit code, and reset a forgotten password. See [Email codes](#email-codes-optional).
- Add, view, edit and delete readings in 4 slots: Morning (fasting), After breakfast, After lunch and After dinner.
- See on the Dashboard which of today's readings are missing and when the next one is usually taken, the week, the last 14 days, the month so far and the recent readings.
- Pick a day in a month calendar that shows how full each day is.
- See the highest, lowest and average value and the number of readings, for a day, for the month so far and for the month before. The month reports show each day from lowest to highest, a summary by slot and a chart for each slot.
- Save a report as a CSV file, or print it.
- Turn on reminders in Settings: each slot at a time of your choice, in your own time zone, in the app and by email. A bell in the header holds them. See [Reminders](#reminders).
- Use it on a phone or with the keyboard, in a light or a dark theme. The sun sets and the moon rises when you change it.

It gives no medical advice and never calls a reading high or low.

## Reminders

Off until a person turns them on. Each slot has its own switch and a time in steps of 30 minutes. The suggested times are 07:00, 09:30, 14:00 and 21:00: they are suggestions, not medical advice.

- A reminder is made for a slot that has no reading, and never for a time that had passed when the reminders were turned on. There is at most one for each date and slot, in the app and by email.
- A person can choose a time zone. It then decides their "today" everywhere. Empty means `APP_TIMEZONE`.
- In the app, the reminders that were missed are made when the app is opened. They are kept for 30 days.
- An email says only "You asked for a reminder: After lunch", with a link that turns the emails off without a login. It is sent at most 2 hours late, only to an address that a code from an email has confirmed, and only with `EMAIL_VERIFICATION=true` and `API_URL` or `APP_URL` set. A person gets at most 4 in 24 hours, and all people together at most 150. An email that fails is not sent again.
- The server has no timer for this. A clock outside calls it: see [docs/deployment.md](docs/deployment.md#reminders). The owner and disabled accounts get none.

## The owner's Control Center

A server can have one owner. The owner has pages at `/owner` to run the site: an overview, users and what each did, open sessions, feedback, website and feature use, emails, health, performance, security with an audit log, settings and privacy.

It never shows a glucose value, a reading's date or slot, or anything else about health. Without an owner, the app works as before: nothing is asked and nothing extra is stored.

**Make the owner.** In `server`, with the database set up, run `npm run owner` yourself in a terminal. It asks for the database, `JWT_SECRET`, an email address, a password and an authenticator app (such as Google Authenticator), and shows 8 recovery codes once. Log in on the website as usual, open the account menu, choose the Control Center, and give the password again and a code from the phone. A change asks for a new code after 10 minutes. The same command changes the phone or password, moves the owner or removes it.

**Look at it with invented data.** The demo needs a database of its own, by default the one in `DATABASE_URL` with `_demo` added. Create it once, with `psql` as in the quick start:

```sql
CREATE DATABASE sweety_demo OWNER sweety;
```

With Docker: `docker compose exec postgres psql -U sweety -c "CREATE DATABASE sweety_demo"`.

Stop `npm run dev` in `server`, because the demo starts its own API on port 4000. Then run `npm run demo:owner` in `server` and `npm run dev` in `client`. It empties the demo database and prints an invented owner with a password and recovery codes. To get in: log in on the website with that email and password, open the account menu, choose Control Center, give the password again, click "Use a recovery code" and type one of the printed codes.

**What users see.** Once there is an owner, each user is asked once whether Sweety may count which pages and features they use. Nothing is counted until they say yes, a No deletes what was counted, and they can change the answer on the Settings or Privacy page. Security entries, such as logins, are kept without asking, and the Privacy page says so. Users delete their account on either page.

**After a new `JWT_SECRET`** the phone's key can no longer be read: run `npm run owner` and choose a new phone.

## Screenshots

| Log in | A message beside the field |
| --- | --- |
| ![The Login page](docs/screenshots/login.png) | ![The dialog to add a reading, refusing 95.5](docs/screenshots/reading-dialog.png) |
| **Readings** | **Monthly report** |
| ![The Readings page with four slot cards and the month calendar](docs/screenshots/readings.png) | ![The Monthly report with its numbers, the chart of each day and the summary by slot](docs/screenshots/report-monthly.png) |
| **Dark theme** | **Phone** |
| ![The Dashboard in the dark theme](docs/screenshots/dashboard-dark.png) | <img src="docs/screenshots/dashboard-phone.png" alt="The Dashboard on a phone" width="260"> |

A [script for a 2 to 3 minute demonstration](docs/demo-script.md) is in `docs`.

## How it works

```mermaid
flowchart TB
  browser["Browser: the React app"]
  web["Web server on the same address<br>(Vite on your computer)"]
  subgraph express["Express API"]
    direction TB
    every["Every request: security headers, no caching,<br>refuse changes from other websites, read the body and cookie"]
    auth["/api/auth<br>limit on failed logins and registrations"]
    data["/api/readings and /api/reports<br>requireAuth: who is logged in?"]
    services["Services: rules and SQL"]
    every --> auth --> services
    every --> data --> services
  end
  db[("PostgreSQL")]
  browser -- "pages and scripts" --> web
  browser -- "/api requests, with the login cookie" --> web
  web -- "passes /api on" --> every
  services --> db
```

**The login cookie.** After a correct password, the server sets a cookie that holds a signed token (a JWT). The browser keeps it, scripts on the page cannot read it, and the browser sends it with every request to `/api`. `requireAuth` checks the signature, and that the user still exists and has not logged out.

## What you need

- Git
- Node.js 22.12 or newer (22, 24 or 26), with npm
- PostgreSQL, installed and running, or Docker with Docker Compose

Tested on Linux with Node.js 22.24, PostgreSQL 16 and 18, and Chromium.

## Quick start

Step 2 has a way with Docker and a way without it. All other steps are the same for both.

### 1. Get the code

```bash
git clone https://github.com/Luckyverma04/sweety.git
cd sweety
```

### 2. Create the databases

Choose one of the two ways.

#### With Docker

In the `sweety` folder:

```bash
docker compose up -d --wait
```

This starts PostgreSQL 16 and creates both databases, with the password that is in `server/.env.example`. Now go to step 3.

- **Stop:** `docker compose stop` keeps the data. The command above starts it again, also after a restart of your computer.
- **Remove:** `docker compose down -v` deletes the database and all its data.
- **Port 5432 is in use:** if it says `address already in use`, another PostgreSQL is running. Stop that one, or change `127.0.0.1:5432` to `127.0.0.1:5433` in `docker-compose.yml`, and use port 5433 in step 3.

#### Without Docker

Open `psql` as the PostgreSQL administrator:

| System | How |
| --- | --- |
| Linux | Run `sudo -u postgres psql` |
| macOS with Homebrew | Run `$(brew --prefix postgresql@16)/bin/psql postgres`, with your own version number |
| macOS with Postgres.app | Double-click a database in the app |
| Windows | Open **SQL Shell (psql)** from the Start menu. Press Enter 4 times, then type the password you chose when you installed PostgreSQL |

Paste these 3 lines, then type `\q` to leave:

```sql
CREATE ROLE sweety LOGIN PASSWORD 'your_password';
CREATE DATABASE sweety OWNER sweety;
CREATE DATABASE sweety_test OWNER sweety;
```

The app uses `sweety`. The tests use `sweety_test`.

You can keep `your_password` as it is, because `server/.env.example` has the same text. To use another password, change it here and in both database addresses in step 3.

#### With a hosted database such as Neon

Do this in place of the two ways above. This was not tested with Neon.

1. Create two databases there, for example `sweety` and `sweety_test`.
2. In step 3, put the connection string of the first one after `DATABASE_URL=`, and of the second one after `TEST_DATABASE_URL=`. The names must differ, because the tests empty the second one.
3. Also set `ALLOW_DEMO_SEED=true` in `server/.env` before `npm run db:seed`. Without it, `db:seed` refuses a database on another computer: the password of the demo user is public, so it must be a choice to add that user there.

`npm run db:setup` creates the tables, as with a local database. The tests talk to the database very often, so over the internet they are slower and can time out. The browser tests add the demo user to the test database, so they need `ALLOW_DEMO_SEED=true` too.

### 3. Start the server

In the `sweety` folder:

```bash
cd server
npm ci
cp .env.example .env
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

In the Windows Command Prompt, use `copy` instead of `cp`.

The last command prints a long random text. Open `server/.env` and put that text after `JWT_SECRET=`, in place of `replace_with_a_long_random_text`. If your PostgreSQL does not use port 5432, change the port in both database addresses too.

Then:

```bash
npm run db:setup
npm run db:seed
npm run dev
```

- `db:setup` creates the tables and prints `Tables are ready.`
- `db:seed` creates the demo user and prints the number of readings.
- `dev` starts the server and prints no message of its own. Leave it running. To check it, open http://localhost:4000/api/health, which shows `{"ok":true}`.

### 4. Start the client

Open a second terminal in the `sweety` folder:

```bash
cd client
npm ci
npm run dev
```

Open the address it prints, normally http://localhost:5173.

### 5. Log in

| Email | Password |
| --- | --- |
| `demo@example.com` | `demo-password` |

The demo user has readings for all of last month and for this month up to today. Two slots are empty today, so you can add a reading.

To get fresh demo data, run `npm run db:seed` in `server` again and log in again. It replaces only the demo user.

### Email codes (optional)

Without this step, the app works as the brief says: register, then log in. No email is sent.

**Try it without a Brevo account.** In `server`, in place of `npm run dev`:

```bash
npm run dev:fake-email
```

No email leaves your computer. Register in the app, then open http://localhost:4025 to see the newest email with its code. For an address that starts with `down-`, the server acts as if Brevo could not be reached. The demo user logs in without a code.

**Send real emails** with [Brevo](https://www.brevo.com). Sending through a real Brevo account was not tried yet.

1. Create an account. In its settings, add the address that sends the emails, and verify it.
2. Create an API key (not an SMTP key). Brevo shows it only once.
3. In `server/.env`, set `EMAIL_VERIFICATION=true`, `BREVO_API_KEY`, `BREVO_SENDER_EMAIL` and `BREVO_SENDER_NAME`. Never put the key anywhere else.
4. Run `npm run db:setup`, then `npm run dev`, and register with an address whose inbox you can open.

If the app says "The email could not be sent", the reason is in the terminal of the server:

| In the terminal | What to do |
| --- | --- |
| `Brevo answered 401 ...` | The key is wrong, or Brevo blocks the internet address of your server. Look at the security settings of your Brevo account |
| `Brevo answered 400 ...` | Check that the sender is verified, and the 3 values |
| `Brevo answered 429 ...` | Too many requests. Wait a few minutes |
| `aborted due to timeout` or `fetch failed` | Brevo cannot be reached. Try again later |

For a forgotten password, the page never shows such an error, because it would tell a stranger who has an account. Look at the terminal.

### If a step fails

| Message | What to do |
| --- | --- |
| `ECONNREFUSED` | PostgreSQL is not running, or it uses another port. Start it (with Docker, repeat the command in step 2), or correct the port in `server/.env` |
| `password authentication failed for user "sweety"` | The password in `server/.env` is not the one from step 2, step 2 was skipped, or another PostgreSQL answers on this port |
| `database "sweety" does not exist` | Do step 2 again |
| `relation "users" does not exist` or another table, or `column "password_version" does not exist` | Run `npm run db:setup`. Do this after every update of the code too. It keeps your data |
| `Too many attempts` in the browser | Wait 15 minutes, or start the server again |
| `Missing environment variables` | Copy `.env.example` to `.env` and fill it in, as in step 3 |
| `EADDRINUSE` | Something else uses port 4000. Change `PORT` in `server/.env` and the address in `client/vite.config.js`, then start both again |
| `Found another Vite dev process for this project` | The client is already running from this folder. Use the address in the message, or stop that client first |
| `Cannot reach the server` in the browser | The server is not running. Look at its terminal |

If port 5173 is in use, the client takes the next free port and prints it.

## Environment variables

The server reads them from `server/.env`. The client has only `VITE_API_URL`, which may stay empty (see [client/.env.example](client/.env.example)).

| Variable | Default | Meaning |
| --- | --- | --- |
| `NODE_ENV` | `development` | `production` marks the cookie `Secure` (HTTPS only) and checks `JWT_SECRET`. `test` uses the test database |
| `PORT` | `4000` | The port of the API |
| `DATABASE_URL` | none, required | The database of the app |
| `TEST_DATABASE_URL` | none, required for the tests | A database with another name. The tests empty it |
| `PRIVACY_CONTACT` | none | An email address for questions, shown on the Privacy page |
| `DEMO_DATABASE_URL` | `DATABASE_URL` with `_demo` added to the name | Only for `npm run demo:owner`, which empties it |
| `JWT_SECRET` | none, required | Signs the logins. A long random text, at least 32 characters in production |
| `APP_TIMEZONE` | `Asia/Kolkata` | Decides which date is today, for people who chose no time zone of their own |
| `LOGIN_LIMIT` | `10` | Failed logins, wrong codes and logins that lead to the code page, from one internet address in 15 minutes |
| `REGISTER_LIMIT` | `20` | Tries to register or to ask for a password reset from one internet address in 15 minutes, also refused ones |
| `TRUST_PROXY` | `0` | How many proxies stand in front of the server |
| `APP_URL` | none | Only behind a rewrite, such as on AWS Amplify: the address that people open. See [docs/deployment.md](docs/deployment.md) |
| `FRONTEND_URL` | none | Only when the client is on another address and calls the API directly: that address, or several with commas. See [docs/deployment.md](docs/deployment.md) |
| `API_URL` | `APP_URL` | The address of the server, for the link in a reminder email. Needed for reminder emails with `FRONTEND_URL` |
| `VITE_API_URL` (client, read while building) | none | The API's address, when it is not behind the address of the pages |
| `ALLOW_DEMO_SEED` | `false` | `true` lets `db:seed` add the demo user in production or on another computer |
| `EMAIL_VERIFICATION` | `false`, required in production | `true` asks a new account for a code from an email, and allows a password reset |
| `BREVO_API_KEY` | none, required with emails | The API key of your Brevo account. A secret |
| `BREVO_SENDER_EMAIL` | none, required with emails | The verified address that sends the emails |
| `BREVO_SENDER_NAME` | none, required with emails | The name beside that address |
| `OTP_EXPIRY_MINUTES` | `5` | How long a code works. This and the next two are at least 1 |
| `OTP_RESEND_COOLDOWN_SECONDS` | `60` | The time until the next code can be sent |
| `OTP_MAX_ATTEMPTS` | `5` | How many times one code can be tried |
| `REMINDER_SECRET` | none | At least 32 characters. Lets a clock outside call `POST /api/jobs/reminders`. Empty: that address does not exist. A secret |

## Tests

PostgreSQL must be running and `server/.env` filled in.

The server and browser tests both use only the database in `TEST_DATABASE_URL`, and they cannot run at the same time. Never put the address of the real database there.

### Server tests

In `server`, the API, the rules, the dates, the emails and the demo data. No test sends an email or needs a Brevo key:

```bash
npm test
```

### Client tests

In `client`, after `npm ci`. They run without a server:

```bash
npm test
```

`npm run lint` checks the code and `npm run build` checks that it builds.

### Browser tests

They start the API and a build of the client themselves, so stop your own servers first: ports 4000 and 5173 must be free. `server` and `client` must be installed with `npm ci`. In the `sweety` folder:

```bash
cd e2e
npm ci
npx playwright install chromium
npm test
```

`npm test` runs the tests four times: with emails off, then the tests in `email-tests` with emails on, where a fake email server takes the place of Brevo, then the tests of the Control Center in `owner-tests`, which have an owner, then the tests in `sites-tests`, where the client and the API are on two different sites, with and without third-party cookies blocked. These need `openssl`. One run at a time:

```bash
npx playwright test
npx playwright test -c playwright.email.config.js
npx playwright test -c playwright.owner.config.js
npx playwright test -c playwright.sites.config.js
```

If port 4000, 5173, 4025 or 4443 is in use, choose other ones with `E2E_API_PORT`, `E2E_WEB_PORT`, `E2E_INBOX_PORT` and `E2E_API_TLS_PORT`, for example `E2E_API_PORT=4600 E2E_WEB_PORT=5600 npm test`.

The browser tests use a build of the client with `vite preview`, which sends the Content-Security-Policy of [customHttp.yml](customHttp.yml).

On Linux, `npx playwright install --with-deps chromium` also installs the system libraries that the browser needs. The tests use Chromium only, and leave their test users in the test database.

GitHub Actions runs all these tests, lint and build for pull requests and for `main`: see [.github/workflows/ci.yml](.github/workflows/ci.yml).

## API

| Method and path | Purpose |
| --- | --- |
| `GET /api/health` | Check that the server is running |
| `POST /api/auth/register` | Create an account from `name`, `email` and `password` |
| `POST /api/auth/login` | Log in with `email` and `password` |
| `POST /api/auth/verify-email` | Finish a new account with `email`, `password` and `code` |
| `POST /api/auth/forgot-password` | Send a code to `email`, if it has an account |
| `POST /api/auth/reset-password` | Set a new `password` with `email` and `code` |
| `POST /api/auth/logout` | Log out |
| `GET /api/auth/me` | The logged-in user, today's date and the hour of the day |
| `GET /api/readings?date=2026-10-15` | List your readings. The date is optional |
| `GET /api/readings?from=2026-10-01&to=2026-10-15` | List your readings from one date to another |
| `POST /api/readings` | Add a reading from `date`, `slot` and `value` |
| `PUT /api/readings/:id` | Edit a reading |
| `DELETE /api/readings/:id` | Delete a reading |
| `GET /api/reports/daily?date=2026-10-15` | The selected date |
| `GET /api/reports/month-to-date?date=2026-10-15` | From the 1st of the month to the selected date |
| `GET /api/reports/monthly?date=2026-10-15` | The whole month before the selected date |

`/me`, the readings and the reports need a login. The slots are `morning_fasting`, `after_breakfast`, `after_lunch` and `after_dinner`.

More addresses, for the Privacy page, the usage choice, account deletion, events and feedback:

| Method and path | Purpose |
| --- | --- |
| `GET /api/privacy` | What the Privacy page needs, for everyone |
| `PUT /api/auth/usage` | Say yes or no with `share`. A yes also names the `version` of the list of counted things, and counts only for the current one |
| `DELETE /api/auth/account` | Delete your account and diary, with `password` |
| `POST /api/events` | A page tells one thing from a fixed list, only after a yes |
| `POST /api/feedback` | Send `topic` and `message` to the owner |

Reminders, with a login (they do not exist for the owner):

| Method and path | Purpose |
| --- | --- |
| `GET /api/reminders/settings` | `settings` (`isOn`, `byEmail`, `timeZone`, `slots`), `defaultTimeZone` and `emailState`: `off`, `unconfirmed` or `confirmed` |
| `PUT /api/reminders/settings` | Save all of `settings`. `slots` holds `isOn` and `time` for each slot |
| `GET /api/reminders?page=1` | `reminders`, 20 a page, with `hasMore` and `unread`. Each has `id`, `date`, `slot`, `dueAt`, `time`, `snoozedTime`, `state` (`unread`, `read`, `dismissed`, `snoozed` or `recorded`) and `snoozedUntil` |
| `POST /api/reminders/read-all` | Mark all as read |
| `POST /api/reminders/:id/read` | Mark one as read |
| `POST /api/reminders/:id/dismiss` | Dismiss one |
| `POST /api/reminders/:id/snooze` | Ask again in 1 hour, in the app only |

While reminders are on, `GET /api/auth/me` also holds `unreadReminders` and `reminderSlots`. After a move west it can hold `lastDay`, a day after today that has a reading and can be looked at.

Without a login: `POST /api/jobs/reminders` with the header `X-Reminder-Secret` makes and sends what is due and answers with counts, and `/api/reminders/unsubscribe?token=...` is the link of an email (`GET` shows a button, `POST` turns the emails off).

The owner's addresses are under `/api/admin`, listed in [server/src/routes/admin.js](server/src/routes/admin.js). Anyone else gets 404 there. One of them, `GET /api/admin/users/:id/journey?from=2026-09-01&to=2026-09-30`, gives the visits of one person: the pages in order, an estimated time on each, and what was opened and finished. It covers at most 92 days, 30 without dates, and gives 20 visits at a time (`before` is the id of the oldest one shown). `source` says whether the server saw something itself (`confirmed`) or a page reported it (`browser`). `null` means not observed.

With email codes, `register` answers 202 with `resendInSeconds` in place of the user, and so does `login` for an account that still waits for its code.

A report has `from`, `to`, `highest`, `lowest`, `average`, `count` and `readings`. Without readings, `highest`, `lowest` and `average` are `null`.

Every error has the same shape. `field` is `null` when no field is to blame.

```json
{ "error": { "field": "value", "message": "Value must be between 40 and 600 mg/dl." } }
```

The statuses are 400, 401, 403, 404, 409, 413, 415, 429, 500, 502 and 503.

## Security

- **Passwords** are stored as bcrypt hashes. No answer contains a password or a hash.
- **The login** is a JWT in an httpOnly, `SameSite=Lax` cookie (with `FRONTEND_URL`: `SameSite=None; Secure; Partitioned`) that lasts 7 days. A log out cancels it on the server too, so a copy of the cookie stops working.
- **Your data only.** Every readings and reports query filters by the logged-in user. Another user's reading gives 404, the same as one that does not exist.
- **Every request names the account on the page.** All tabs of a browser share one login. If another tab logged in as someone else, the server refuses the request and the page loads again, so nothing is saved for the wrong person.
- **Guessing is limited.** After 10 failed logins (a login that sends a new code counts too), or 20 tries to register (also refused ones), from one internet address, the server refuses more for 15 minutes. A wrong email takes as long as a wrong password.
- **Email codes** come from `crypto.randomInt`. The database holds only a keyed hash (HMAC) of each. A code works for 5 minutes, once, and for 5 attempts, and a new one replaces it. One SQL statement counts and compares, so many requests at the same moment gain nothing.
- **An email that fails lets nobody in.**
- **A new password** ends every login on every device.
- **Emails** never say what Sweety is for, and hold no reading, no name and no picture. Only a reminder email has a link: the one that turns these emails off.
- **Other websites cannot change anything.** The server refuses such requests, except from the exact addresses in `FRONTEND_URL`, which alone get CORS headers. Two addresses take no cookie and have no such check: the one of the clock, which needs `REMINDER_SECRET`, and the one that turns reminder emails off, which needs a token signed by the server. It sends security headers with Helmet, and tells the browser not to keep any answer.
- **SQL** always uses parameters. The database also checks the value range, the slot names and one reading per slot.
- **No other site.** The running app loads its fonts and icons from itself. It sends nothing elsewhere, except the emails to Brevo if you turn them on. Brevo then sees the addresses and the codes.

- **The owner** needs the password and a code from a phone. The console's pages are not in the code that other users download, and every change is written to a log.

Its limits:

- The audit log stops the app and mistakes from changing it, not someone with the database password. Whoever runs the database can read everything in it, also the diaries.
- The owner sees the time of the entry "a reading was added", which tells roughly when a person measured, if they share usage and enter readings at once.
- A feedback message keeps numbers that are written as words.
- The time on a page is estimated from when the next page was opened, so it also counts time away from the screen. A page can fail to report something, so "not observed" does not mean "did not happen".
- The owner sees when a person was last active only while a login of theirs is open, so at most for 7 days.
- Old data is deleted when the server starts and then twice a day, so a server that sleeps keeps it until it wakes.
- Numbers for the console wait up to 10 seconds in memory, and are lost if the server is killed. A server that sleeps records no uptime and deletes nothing until it wakes.
- The authenticator was tested with codes made by the tests, not with a real phone.

- A login made by an older version of Sweety has no id, so a log out cannot cancel a copy of it. It ends after at most 7 days.
- The login limit counts in the memory of one server. A restart clears it, people behind one address share it, and someone with many addresses can try more often.
- Behind a proxy or a hosting service, `TRUST_PROXY` must be the number of proxies. With a wrong number, all visitors share one limit, or can escape it.
- In production the server refuses a short or example `JWT_SECRET`. It cannot tell if a long one is easy to guess.
- The demo password is public. `db:seed` cannot recognise a real database behind a tunnel on `localhost`.
- Without email codes, registration says when an email is already used, so it shows who has an account. With them, the pages and answers are the same for every address.
- The limits count for each internet address. Someone with many addresses, or with patience, can still use up the emails of a day (Brevo's free plan sends 300), and then nobody gets a code until the next day.
- With email codes, a stranger who knows an address can use up its 5 emails or 5 attempts, so its owner waits up to an hour for a new code. A stranger who registers the address while its owner waits for the code makes that code useless for the owner, who then registers again. The stranger gets nothing either way.
- Helmet's security headers cover the API's answers. [customHttp.yml](customHttp.yml) sets those of the client's files on classic Amplify Hosting, and another host must set them itself. Amplify Gen 3 cannot: there the Content-Security-Policy is written into the page, when `VITE_API_URL` is set.

## Notes

### Assumptions and decisions

The brief left some choices open. These are the main ones. [PLAN.md](PLAN.md#decisions-and-assumptions) has the full list.

- After you register, you go to the Login page. You are not logged in automatically. With email codes, the right code logs you in.
- Email codes are off by default, so that the app runs without an account at another company. Accounts made before, or while they were off, never need a code.
- Readings are whole numbers, so 95.5 is refused.
- On a day with 4 readings, a new one gets "You can add only 4 readings per day." This check comes before the check for a used slot. Otherwise nobody would ever see it, because there are only 4 slots.
- A report needs a date, and the date cannot be in the future.
- An average exactly halfway is rounded up: 100.25 becomes 100.3.
- A day without a reading is a gap in the chart, never 0.
- A password needs at least 8 characters and at most 72 bytes, because bcrypt ignores the rest.
- The server decides which day is today, in `APP_TIMEZONE` or in the time zone that a person chose: a server that used UTC would refuse today's date in India until 5:30 in the morning. After a move west, a reading that was saved for the next day can still be seen, corrected and deleted, but no new one can be added there.
- A time that the clocks skip, at the start of summer time, counts as the time an hour later. A time that comes twice counts once, the first time.
- Dates are text, such as `2026-10-15`. A JavaScript date can move to the day before in some time zones.
- The rules live on the server. The client shows the server's message beside the field, so the two cannot disagree.
- A report is one SQL statement, so its numbers and its list are from the same moment.
- One small chart for each slot, not one chart with 4 lines: the lines after breakfast, lunch and dinner would often cover each other. All 4 use the same scale.

### Known limits

- With the client and the API on two addresses, Safari before 26.2 cannot log in. See [Deploying](#deploying).
- One browser holds one login. A log in or log out in one window reloads the others, and an open form there is lost.
- `db:setup` adds missing tables and columns, and keeps all data. It is no full migration tool.
- The demo user has no real inbox, so its password cannot be reset by email.
- Brevo's free plan has a daily limit of emails. Later ones can arrive after their code has expired.
- If one user sends several edits at the same instant, one can fail with "Something went wrong. Please try again." Nothing wrong is saved.
- After 10 seconds without an answer, the client shows a message. A save may have arrived all the same. You can try again: the same slot cannot be filled twice. Only the first request of a visit waits longer, for a hosted server that is waking up.
- A log out needs the database. When it is down, you stay logged in and see the error.
- The API has pages only for the list of reminders.
- The bell shows a new reminder when the page is opened or shown again, and at most 5 minutes later while it stays in view. There are no notifications from the browser or the phone.
- A reminder email is lost if Brevo does not answer, or if the server stops at the moment of sending. The daily limit of 150 is counted over the last 24 hours, and the emails of a deleted account no longer count.
- Reminder emails were never sent through a real Brevo account. It is not known if Brevo keeps the `List-Unsubscribe` headers that the server gives it.
- The API listens on all network addresses of the computer, not only on `localhost`.
- It was not tested in Firefox or Safari, on macOS or Windows, on a real phone, or with a screen reader.

## Stack

| What | With | Why |
| --- | --- | --- |
| Client | React, Vite, React Router | Small and well known. Vite also passes `/api` to the server, so no CORS is needed |
| Styles | Tailwind CSS | The styles are beside the markup, with one list of colours for both themes |
| Dialogs and menus | Radix UI | The focus, Escape, arrow keys and screen reader roles are easy to get wrong by hand |
| Charts, icons, font | Recharts, Lucide, Atkinson Hyperlegible Next | The font was made for people with low vision. It is bundled with the app |
| Server | Node.js, Express, bcrypt, jsonwebtoken, cookie-parser, dotenv, Helmet, express-rate-limit | A small API with well known parts |
| Database | PostgreSQL with `pg` and plain SQL, no ORM | Small tables and short queries |
| Emails | Brevo, with Node's own `fetch` | One request, so no package is needed |
| Tests | Vitest, Supertest, Testing Library, jsdom, Playwright, axe | Server, client and whole app in a real browser |

The code is JavaScript with ES modules.

```text
amplify.jsonc          how AWS Amplify Gen 3 builds the client
amplify.yml            how classic Amplify Hosting builds the client
customHttp.yml         the headers of the client on classic Amplify Hosting
server/db              tables, setup and demo data
server/src             routes, services, middleware and helpers
server/tests           API, rules, dates and demo data
client/src             pages, components, hooks and the logged-in user
client/tests           parts of the client, with a faked network
e2e/tests              the whole app in a browser
e2e/email-tests        the same, with emails on
e2e/owner-tests        the Control Center
```

[PLAN.md](PLAN.md) has the build plan. [CLAUDE.md](CLAUDE.md) has the project rules and every error message.

## Performance

Measured on 25 December 2026: the commit before this work (`7b62558`) against this one, in turns, on one machine with 4 cores, Node 22 and PostgreSQL 16. **These are lab numbers on one machine.** Nothing was measured on a hosted service or a real phone, and they will differ there.

**What got better**

| What | Before | After |
| --- | --- | --- |
| `/me` when the database is far away, simulated* | 66 ms | 34 ms |
| `/me` after 11 seconds without a request, simulated* | 295 ms | 36 ms |
| The same on a local database | 12 ms | 4 ms |
| Phone: click on Monthly, time the page is blocked | 310 ms | 90 ms |
| Phone: click on Month-to-date, time until ready | 544 ms | 346 ms |
| Phone: click on Month-to-date, time blocked | 298 ms | 78 ms |
| Lighthouse phone score, Month-to-date and Monthly | 85 and 84 | 89 and 89 |
| Lighthouse, time blocked on Month-to-date and Monthly | 441 and 453 ms | 301 and 307 ms |
| A database that does not answer | no answer after 14 s | an error message after 8 s |
| A sleeping server, faked: 60 s to wake, behind a 30 s limit | an error after 10 s | a message after 4 s, Login after 60 s |

**What did not change**

| What | Before | After |
| --- | --- | --- |
| Readings and reports from the API, local | 2.3 to 2.8 ms | 2.5 to 2.9 ms |
| Add, edit and delete a reading, local | 2.0 to 3.4 ms | 2.0 to 3.7 ms |
| Log in (bcrypt, slow on purpose) | 75 ms | 75 ms |
| Readings and saves, database far away* | 66 to 131 ms | 66 to 131 ms |
| First `/me` after a server start, database far away* | 358 ms | 320 ms |
| 40 requests at once, database far away* | 263 ms | 265 ms |
| Lighthouse phone score: Login, Register, Forgot password, Daily | 99 | 99 |
| Lighthouse phone score: Readings | 98 | 98 |
| Lighthouse phone score: Dashboard | 92 | 90 |
| Phone: largest part of each page is shown after | 2.0 to 2.9 s (Daily 2.0 s) | 2.0 to 2.9 s (Daily 2.1 s) |
| Desktop score, every page | 100 | 100 |
| Script downloaded, per page | 131 to 254 KB | 131 to 255 KB |
| Layout jumps on a phone (CLS) | 0.000 | 0.000 |

The Dashboard did not get faster: its chart is near the top, so it is drawn at once as before. Opening it was blocked 420 ms before and 494 ms after in one test, but two tests with 15 turns each found no difference (371 and 360 ms, 363 and 385 ms). The new design came after these numbers. Since then, the Dashboard asks for its chart one frame later, so that a phone does not load it ahead of the greeting.

\* A **simulation**, not Neon: 2.9 million readings, 30 ms added to every round trip, with TLS and a password. If Render and Neon are in the same region, the real delay should be much smaller, and so should the gain.

## Deploying

The client is on AWS **Amplify Gen 3** (`https://sweety.amplify.app`), the API on Render (`https://sweety-4394.onrender.com`), with Neon and Brevo. The steps, the checks and the way back are in [docs/deployment.md](docs/deployment.md).

The two are different sites, so the client is built with `VITE_API_URL` and the server has `FRONTEND_URL`. The login cookie is then `SameSite=None; Secure; Partitioned`, which **Safari before 26.2 does not keep**. For those browsers, host the client so that `/api` is on the same address (classic Amplify Hosting or a Render Static Site): the same document says how, with no change of code.

**Not yet checked on the live services:** this setup was tested here only, in Chromium, on two invented sites. `TRUST_PROXY` must be measured again at the Render address.

## AI tools used

Claude Code, by Anthropic, was used to plan, write, test and review the code, in small steps with pull requests. Lucky Verma set the rules in `CLAUDE.md`, approved the plan and made the product decisions.

Claude Code also did the final security review, the redesign, and the client and browser tests. Code from shadcn/ui was rewritten for this app. The pictures are drawn for it, in SVG and CSS. 21st.dev was used for ideas.

## Credits

The sources and licences of the borrowed designs and of the font are in [client/THIRD_PARTY.md](client/THIRD_PARTY.md).
