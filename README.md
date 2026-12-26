# Sweety

Sweety is a blood glucose diary for people with diabetes. You record up to 4 readings a day and see daily, month-to-date and monthly reports. The site's owner has a Control Center that shows how the app is used, step by step, with consent and privacy built in. It is a take-home assignment, built with React, Express and PostgreSQL.

**Live: <https://sweety.amplify.app>**

- **Create your own account to try it.** The live server emails you a 6-digit code to confirm the address.
- **What the owner of the site sees:** your name, a shortened email address (the whole one only on request, which is logged), when you joined and were last active, your logins with the browser, system and kind of device, other security entries such as a failed login or a new password, and any message you send. Which pages and features you use is counted only after you say yes. The Control Center never shows your readings; only someone with access to the database itself could read them. The [Privacy page](https://sweety.amplify.app/privacy) has the details.

![The Dashboard: the week, the four readings of today, and the start of a chart of 14 days](docs/screenshots/dashboard.webp)

## Contents

- [The brief and where it is](#the-brief-and-where-it-is)
- [Features](#features)
- [The owner's Control Center](#the-owners-control-center)
- [How it works](#how-it-works)
- [Quick start](#quick-start)
- [Environment variables](#environment-variables)
- [Tests](#tests)
- [API](#api)
- [Security](#security)
- [Notes](#notes): decisions and known limits
- [Performance](#performance)
- [Deploying](#deploying)
- [AI tools used](#ai-tools-used) and [credits](#credits)

## The brief and where it is

The requirements of Kenpath, as written in [PLAN.md](PLAN.md#the-brief-from-kenpath).

| Requirement | Where it is |
| --- | --- |
| Register with name, email and password, then log in | The Create your account and Log in pages |
| Passwords are hashed with bcrypt | [server/src/services/users.js](server/src/services/users.js) |
| A user sees only their own readings | Every readings and reports query filters by the logged-in user |
| Add, view, edit and delete readings with a date, a slot and a value in mg/dl | Dashboard and Readings pages |
| The 4 slots: Morning (fasting), After breakfast, After lunch, After dinner | One card for each |
| A clear message when a validation rule fails | Beside the field, with the exact words of [CLAUDE.md](CLAUDE.md) |
| Highest, lowest, average (1 decimal) and number of readings | Reports page |
| Daily lists each reading with its slot; Month-to-date from the 1st; Monthly the whole previous month | The 3 reports |
| A friendly empty state without readings | Each report |
| Public GitHub repo with regular commits | This repository |
| README with install, database setup, running server, client and tests, and Notes | [Quick start](#quick-start), [Tests](#tests), [Notes](#notes) |
| `.env.example` with every variable and no real secrets | [server/.env.example](server/.env.example), [client/.env.example](client/.env.example) |
| Seed script with a demo user and sample readings | `npm run db:seed`, in [step 3](#3-start-the-server) |
| Screenshots, or a recording | This page. A [script for a recording](docs/demo-script.md) is in `docs` |

## Features

- Register, log in and log out. With emails turned on: confirm a new account with a 6-digit code, and reset a forgotten password. See [Email codes](#email-codes-optional).
- Add, view, edit and delete readings in 4 slots.
- See on the Dashboard which of today's readings are missing, when the next one is usually taken, the week, the last 14 days, the month so far and the recent readings.
- Pick a day in a month calendar that shows how full each day is.
- See the highest, lowest and average value and the number of readings, for a day, for the month so far and for the month before. The month reports show each day from lowest to highest, a summary by slot and a chart for each slot.
- Save a report as a CSV file, or print it.
- Turn on reminders, with a bell in the header. See [Reminders](#reminders).
- Use it on a phone or with the keyboard, in a light or a dark theme.

It gives no medical advice and never calls a reading high or low. All pictures below show invented data on a local server.

### Log in and sign up

The pages before the login fit into one screen at usual window sizes.

| Log in | Create your account |
| --- | --- |
| ![The Log in page with email, password and a link to create an account](docs/screenshots/login.webp) | ![The Create your account page with name, email and password](docs/screenshots/register.webp) |

### Dashboard, light and dark

The sun sets and the moon rises when you change the theme.

| Light | Dark |
| --- | --- |
| ![The Dashboard in the light theme, two of four readings recorded](docs/screenshots/dashboard.webp) | ![The same Dashboard in the dark theme, with a moon over the hills](docs/screenshots/dashboard-dark.webp) |

### Readings

| Readings and the month calendar | A rule that fails |
| --- | --- |
| ![The Readings page with four slot cards and a calendar with a dot for each recorded reading](docs/screenshots/readings.webp) | ![The dialog to add a reading refuses 95.5 and asks for a whole number](docs/screenshots/reading-dialog.webp) |

### Reports

| Daily | Monthly |
| --- | --- |
| ![The Daily report with average, highest, lowest, count and each slot](docs/screenshots/report-daily.webp) | ![The Monthly report with its four numbers, the chart of each day and the summary by time of day](docs/screenshots/report-monthly.webp) |

### Reminders

Off until a person turns them on. Each slot has its own switch and a time in steps of 30 minutes. The suggested times are 07:00, 09:30, 14:00 and 21:00: they are suggestions, not medical advice.

- A reminder is made for a slot that has no reading, and never for a time that had passed when the reminders were turned on. There is at most one for each date and slot, in the app and by email.
- A person can choose a time zone. It then decides their "today" everywhere. Empty means `APP_TIMEZONE`.
- In the app, the reminders that were missed are made when the app is opened. They are kept for 30 days.
- An email says only "You asked for a reminder: After lunch", with a link that turns the emails off without a login. It is sent at most 2 hours late, only to an address that a code from an email has confirmed, and only with `EMAIL_VERIFICATION=true` and `API_URL` or `APP_URL` set. A person gets at most 4 in 24 hours, and all people together at most 150. An email that fails is not sent again.
- The server has no timer for this. A clock outside calls it: see [docs/deployment.md](docs/deployment.md#reminders). The owner and disabled accounts get none.

The Settings page holds your profile, the theme, the reminders and a link to the Privacy page. With an owner, it also holds feedback and your choice about counting. You can delete your account there.

| Settings | The bell |
| --- | --- |
| ![The Reminders section of Settings: four times of day, their times and the time zone](docs/screenshots/settings-reminders.webp) | ![The list behind the bell with one new reminder that can be opened, put off, marked read or dismissed](docs/screenshots/bell.webp) |

### On a phone

<img src="docs/screenshots/phone.webp" alt="The Dashboard on a phone, with the menu at the bottom" width="250"> <img src="docs/screenshots/phone-login.webp" alt="The Log in page on a phone, in one screen" width="250">

## The owner's Control Center

A server can have one owner. The owner has pages at `/owner` to run the site and to follow how the app is used. Without an owner, the app works as before: nothing is asked and nothing extra is stored.

It never shows a glucose value, a reading's date or slot, or anything else about health.

![The Overview of the Control Center with numbers of users, a chart of active people per day and what needs a look](docs/screenshots/owner-overview.webp)

### All its pages

| Page | What it shows | What the owner can do |
| --- | --- | --- |
| Overview | Number of users, new this week, active today, in 7 and 30 days, active people per day (active: only people who said yes), what needs a look, how the server runs | Choose the period |
| Users | Name, shortened email, when they joined, when last active, whether they share usage, active or disabled | Search, filter, sort, open a person |
| A person | The same facts, open sessions, their activity and their journey | Show the whole email address, end all sessions, disable or enable the account |
| Activity | The newest entries of everyone | Filter by kind, period and device |
| Sessions | Who is logged in: device, start, last seen | End one session |
| Feedback | What people wrote, with digits replaced by `#` | Mark as done, open again |
| Website | Only of people who said yes: page views, visits, usual length of a visit, pages, common ways between pages, devices, systems, browsers | Choose the period |
| Features | How many people used readings, reports, CSV and feedback, how often, and how many come back week by week. Only people who said yes | Choose the period |
| Emails | Emails sent and failed, the daily limit of Brevo, refused codes. No address | Choose the period |
| Health | Server up since, memory, database answer time and size, last clean-up | Look |
| Performance | For each API route: requests, speed, refused and failed. Server errors and how long the app took to open | Choose the period |
| Security | Failed logins, refused codes, limits reached, and the audit log | Choose the period, read the log |
| Settings | Switches for new accounts, usage counting, feedback and CSV; how long data is kept | Change them, show one message to all users |
| Privacy | Rows, size and age of what is held, and how many said yes or no | Delete old data now |

| Users | Website use |
| --- | --- |
| ![The Users page with invented names, shortened email addresses, join dates and whether each shares usage](docs/screenshots/owner-users.webp) | ![The Website page with page views, visits, pages and the most common ways between pages](docs/screenshots/owner-usage.webp) |
| **Features** | **Feedback** |
| ![The Features page with who used what and a table of who comes back](docs/screenshots/owner-features.webp) | ![Feedback messages with topic, name and a button to mark each as done](docs/screenshots/owner-feedback.webp) |
| **Security** | **Audit log** |
| ![The Security page with failed logins, refused codes and limits reached](docs/screenshots/owner-security.webp) | ![The audit log: console opened, activity of a person opened, sessions ended, a setting changed](docs/screenshots/owner-audit.webp) |
| **Settings** | |
| ![Switches for new accounts, usage counting, feedback and CSV, and a message to all users](docs/screenshots/owner-settings.webp) | |

### Following one person's journey

Sweety asks each user once whether it may count which pages and features they use. It is a part of the page, not a box over it, so nobody must answer to go on. A yes gives the owner the path of that person through the app. A No deletes at once what was counted. The answer can be changed on the Settings or Privacy page.

![The question on the Dashboard: May Sweety count which pages and features you use, with Yes and No](docs/screenshots/consent-question.webp)

**Activity** is the timeline of one person, by day and visit.

![The activity of an invented person: visits with their length and device, and each entry with its time](docs/screenshots/owner-timeline.webp)

**Journey** adds it up over up to 92 days: the visits, the pages in their order, an estimated time on each, the ways from page to page, and which features were opened and finished.

| Summary | One visit, step by step |
| --- | --- |
| ![The Journey tab: visits, days, time, pages opened, and which features were opened and finished](docs/screenshots/owner-journey-summary.webp) | ![One visit opened: logged in, Dashboard, Readings, reading form, reading added, daily report, monthly report](docs/screenshots/owner-journey-visit.webp) |

Each step says where it comes from. **Confirmed** is what the server did itself. **Reported by the browser** is what a page told it, which can get lost. **Estimated** times are worked out from when entries arrived: a visit ends after 30 quiet minutes, and the time on a page lasts until the next page or log out. **Not observed** does not mean that it did not happen.

| What the owner sees | When it is counted | What the owner never sees with it |
| --- | --- | --- |
| Account made, email confirmed, login, failed login, log out, refused code, new password, limit reached, account deleted | Kept without asking, for security, when the server has an owner | Passwords, codes, the internet address |
| List of logins: browser, system, kind of device, start, last use | Kept without asking, until each login expires after 7 days | A device fingerprint |
| Pages opened and their order, estimated time on each | Only after a yes | Which day of the diary was looked at |
| Reports viewed (which of the 3) and saved as a file | Only after a yes | The numbers in the report |
| A reading added, changed or deleted | Only after a yes | The value, the slot and the date of the reading |
| Reading form opened, or closed without saving | Only after a yes | What was typed |
| Theme changed, reminders turned on or off, read, dismissed or put off | Only after a yes | Which slot the reminder was for |
| Page errors (the kind only), how long the app took to open | Only after a yes | The text of the error |
| A feedback message, with the sender's name | When the person sends it | Digits: they are replaced by `#` before storing. Numbers written as words stay |

- The time of the entry "a reading was added" tells roughly when a person measured, if they enter readings at once. The Privacy page says so to users.
- If Sweety starts to count more, people who said yes before are asked again, and nothing is counted until they say yes.
- The owner's own use is never counted. While the owner has switched counting off, no usage is stored.
- Usage entries are deleted after 90 days (the owner can choose 30, 90 or 180), security entries and feedback after 365 (or 180), at the next clean-up.
- Opening one person's activity or journey is written into the audit log, once an hour for each person. So are opening the Control Center, showing an email address, ending sessions, disabling and enabling, marking feedback, changing a setting, deleting old data, and making or changing the owner. Looking at the other pages is not logged, also not the Activity page, which shows the newest entries of everyone with their names. A line of the log cannot be changed or removed through the app for a year.
- The owner can end logins and disable an account, but cannot open a diary, log in as a user or set a user's password.
- A user can delete their account on the Settings or Privacy page.

### How the owner is made and protected

- **One owner at most.** The database enforces it. No page of the website can make one.
- **Make the owner.** In `server`, with the database set up, run `npm run owner` yourself in a terminal. It asks for the database, `JWT_SECRET`, an email address, a password of at least 15 characters and an authenticator app (such as Google Authenticator), and shows 8 recovery codes once. The same command changes the phone or password, moves the owner or removes it.
- **Open the Control Center.** Log in on the website as usual, open the account menu, choose Control Center, and give the password again and a code from the phone. A recovery code works once in place of the phone.
- **It closes by itself** after 15 minutes without use, and after 4 hours at the latest. A change needs a code from the last 10 minutes. After 5 wrong tries it locks for 15 minutes.
- **Others get 404** from every owner address of the API, see the Not found page at `/owner`, and do not download the console's code.
- **After a new `JWT_SECRET`** the phone's key can no longer be read: run `npm run owner` and choose a new phone.

**Look at it with invented data.** The demo needs a database of its own, by default the one in `DATABASE_URL` with `_demo` added. Create it once, with `psql` as in the quick start:

```sql
CREATE DATABASE sweety_demo OWNER sweety;
```

With Docker: `docker compose exec postgres psql -U sweety -c "CREATE DATABASE sweety_demo"`.

Stop `npm run dev` in `server`, because the demo starts its own API on port 4000. Then run `npm run demo:owner` in `server` and `npm run dev` in `client`. It empties the demo database and prints an invented owner with a password and recovery codes. To get in: log in on the website with that email and password, open the account menu, choose Control Center, give the password again, click "Use a recovery code" and type one of the printed codes.

## How it works

```mermaid
flowchart TB
  browser["Browser: React app<br>diary, reports, Control Center"]
  clock["A clock outside<br>(reminders only)"]
  web["Pages and scripts<br>(Vite on your computer, Amplify live)"]
  subgraph express["Express API"]
    direction TB
    every["Every request: security headers, no caching,<br>refuse changes from other websites"]
    auth["/api/auth<br>limit on failed logins and registrations"]
    data["/api/readings, /api/reports, /api/reminders,<br>/api/events, /api/feedback<br>requireAuth: who is logged in?"]
    admin["/api/admin<br>only the owner, password and phone code"]
    jobs["/api/jobs/reminders<br>secret header"]
    services["Services: rules and SQL"]
    every --> auth --> services
    every --> data --> services
    every --> admin --> services
    jobs --> services
  end
  db[("PostgreSQL")]
  brevo["Brevo<br>emails, optional"]
  web --> browser
  browser -- "/api requests with the login cookie" --> every
  clock --> jobs
  services --> db
  services --> brevo
```

On your computer, Vite passes `/api` on, so the pages and the API have one address. On the live site they have two: see [Deploying](#deploying).

**The login cookie.** After a correct password, the server sets a cookie that holds a signed token (a JWT). The browser keeps it, scripts on the page cannot read it, and the browser sends it with every request to `/api`. `requireAuth` checks the signature, and that the user still exists and has not logged out.

### Stack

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
server/db              tables, setup, the owner command and invented data
server/src             routes, services, middleware and helpers
server/tests           API, rules, dates and demo data
client/src             pages, components, hooks and the logged-in user
client/tests           parts of the client, with a faked network
e2e/tests              the whole app in a browser
e2e/email-tests        the same, with emails on
e2e/owner-tests        the Control Center
e2e/sites-tests        client and API on two different sites
art                    the Blender scripts that make the scene pictures
docs                   deployment, API, security limits, performance, pictures
```

[PLAN.md](PLAN.md) has the build plan. [CLAUDE.md](CLAUDE.md) has the project rules and every error message.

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

Do this in place of the two ways above. The live site uses Neon, but these steps for your own computer were not tried with it.

1. Create two databases there, for example `sweety` and `sweety_test`.
2. In step 3, put the connection string of the first one after `DATABASE_URL=`, and of the second one after `TEST_DATABASE_URL=`. The names must differ, because the tests empty the second one.
3. Also set `ALLOW_DEMO_SEED=true` in `server/.env` before `npm run db:seed`. Without it, `db:seed` refuses a database on another computer: the password of the demo user is in the public code, so it must be a choice to add that user there.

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
- `db:seed` adds an invented user with readings to your own database, and prints how many readings and the email and password to log in with.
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

Log in with the email and password that `npm run db:seed` printed in your terminal. That user has readings for all of last month and for this month up to today. Two slots are empty today, so you can add a reading. You can also make a new account with "Create an account".

To get fresh data, run `npm run db:seed` in `server` again and log in again. It replaces only that user.

### Email codes (optional)

Without this step, the app works as the brief says: register, then log in. No email is sent.

**Try it without a Brevo account.** In `server`, in place of `npm run dev`:

```bash
npm run dev:fake-email
```

No email leaves your computer. Register in the app, then open http://localhost:4025 to see the newest email with its code. For an address that starts with `down-`, the server acts as if Brevo could not be reached. The seeded user logs in without a code.

**Send real emails** with [Brevo](https://www.brevo.com). The automated tests never send through a real Brevo account.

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

| Where | What | Tests |
| --- | --- | --- |
| `server` | API, rules, dates, emails, the owner and the invented data | 883 in 55 files |
| `client` | Parts of the client, with a faked network | 243 in 30 files |
| `e2e` | The whole app in Chromium, with accessibility checks by axe | 128 in four runs: 90, 12, 10 and 16 |

All passed on 26 December 2026, on the development machine.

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

The addresses for reminders, privacy, account deletion, events, feedback and the owner, and the shape of the answers and errors, are in [docs/api.md](docs/api.md).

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

The main limits: the login limit counts in the memory of one server; whoever runs the database can read everything in it, also the diaries; and `TRUST_PROXY` must match the number of proxies. All of them are in [docs/security.md](docs/security.md).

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

- With the client and the API on two addresses, Safari before 26.2 cannot keep the login; the app says so, and one address solves it ([docs/deployment.md](docs/deployment.md)).
- One browser holds one login. A log in or log out in one window reloads the others, and an open form there is lost.
- `db:setup` adds missing tables and columns, and keeps all data. It is no full migration tool.
- The seeded demo user has no real inbox, so its password cannot be reset by email.
- Brevo's free plan has a daily limit of emails. Later ones can arrive after their code has expired.
- If one user sends several edits at the same instant, one can fail with "Something went wrong. Please try again." Nothing wrong is saved.
- After 10 seconds without an answer, the client shows a message. A save may have arrived all the same. You can try again: the same slot cannot be filled twice. Only the first request of a visit waits longer, for a hosted server that is waking up.
- A log out needs the database. When it is down, you stay logged in and see the error.
- The API has pages only for the list of reminders.
- The bell shows a new reminder when the page is opened or shown again, and at most 5 minutes later while it stays in view. There are no notifications from the browser or the phone.
- A reminder email is lost if Brevo does not answer, or if the server stops at the moment of sending. The daily limit of 150 is counted over the last 24 hours, and the emails of a deleted account no longer count.
- Sending through a real Brevo account is not part of any test, and reminder emails were not tried with one. It is not known if Brevo keeps the `List-Unsubscribe` headers that the server gives it.
- The API listens on all network addresses of the computer, not only on `localhost`.
- It was not tested in Firefox or Safari, on macOS or Windows, on a real phone, or with a screen reader.

## Performance

Lab measurements on one machine, before and after a round of speed work: for example, `/me` on a local database went from 12 ms to 4 ms, and the time a phone is blocked after a click on Monthly from 310 ms to 90 ms. Nothing was measured on a hosted service or a real phone. The method and all numbers, also those that did not change, are in [docs/performance.md](docs/performance.md).

## Deploying

The client is on AWS **Amplify Gen 3** (`https://sweety.amplify.app`), the API on Render (`https://sweety-4394.onrender.com`), with Neon and Brevo. The steps, the checks and the way back are in [docs/deployment.md](docs/deployment.md).

The two are different sites, so the client is built with `VITE_API_URL` and the server has `FRONTEND_URL`. The login cookie is then `SameSite=None; Secure; Partitioned`. The same document says how to host both behind one address, with no change of code.

**Not covered by tests:** the browser tests of this setup use two invented sites on one machine, in Chromium, not the live services. After a change of hosting, run the checks in the deployment document, also the two for `TRUST_PROXY`.

## AI tools used

Claude Code, by Anthropic, was used to plan, write, test and review the code, in small steps with pull requests. Lucky Verma set the rules in `CLAUDE.md`, approved the plan and made the product decisions.

Claude Code also did the final security review, the redesign, and the client and browser tests. Code from shadcn/ui was rewritten for this app. The pictures are made for it: scenes rendered by code in Blender ([art](art/README.md)), and drawings in SVG and CSS. 21st.dev was used for ideas.

## Credits

The sources and licences of the borrowed designs and of the font are in [client/THIRD_PARTY.md](client/THIRD_PARTY.md).
