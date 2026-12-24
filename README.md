# Sweety

Sweety is a small web app for people with diabetes. You record up to 4 blood glucose readings a day and see daily, month-to-date and monthly reports. The two month reports also draw every reading in a line chart for each slot.

![The Readings page with two readings for today](docs/screenshots/readings.png)

More screenshots: [an error message](docs/screenshots/error.png), [the Daily report](docs/screenshots/report-daily.png), [the Monthly report with its charts](docs/screenshots/report-monthly.png) and [the app on a phone](docs/screenshots/phone.png).

## What you need

- Git
- Node.js 22.12 or newer (22, 24 or 26), with npm
- PostgreSQL, installed and running, or Docker with Docker Compose

Tested on Linux with Node.js 22.24, PostgreSQL 16 and Chromium.

## Run the app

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

### If a step fails

| Message | What to do |
| --- | --- |
| `ECONNREFUSED` | PostgreSQL is not running, or it uses another port. Start it (with Docker, repeat the command in step 2), or correct the port in `server/.env` |
| `password authentication failed for user "sweety"` | The password in `server/.env` is not the one from step 2, step 2 was skipped, or another PostgreSQL answers on this port |
| `database "sweety" does not exist` | Do step 2 again |
| `relation "users" does not exist`, or `"cancelled_logins"` | Run `npm run db:setup`. Do this after every update of the code too. It keeps your data |
| `Too many attempts` in the browser | Wait 15 minutes, or start the server again |
| `Missing environment variables` | Copy `.env.example` to `.env` and fill it in, as in step 3 |
| `EADDRINUSE` | Something else uses port 4000. Change `PORT` in `server/.env` and the address in `client/vite.config.js`, then start both again |
| `Found another Vite dev process for this project` | The client is already running from this folder. Use the address in the message, or stop that client first |
| `Cannot reach the server` in the browser | The server is not running. Look at its terminal |

If port 5173 is in use, the client takes the next free port and prints it.

## Run the tests

PostgreSQL must be running. In `server`:

```bash
npm test
```

The tests empty the database in `TEST_DATABASE_URL` each time. Never put the address of the real database there.

The client has no automated tests yet. In `client`, `npm run lint` checks the code and `npm run build` checks that it builds.

## API

| Method and path | Purpose |
| --- | --- |
| `GET /api/health` | Check that the server is running |
| `POST /api/auth/register` | Create an account from `name`, `email` and `password` |
| `POST /api/auth/login` | Log in with `email` and `password` |
| `POST /api/auth/logout` | Log out |
| `GET /api/auth/me` | The logged-in user and today's date |
| `GET /api/readings?date=2026-10-15` | List your readings. The date is optional |
| `GET /api/readings?from=2026-10-01&to=2026-10-15` | List your readings from one date to another |
| `POST /api/readings` | Add a reading from `date`, `slot` and `value` |
| `PUT /api/readings/:id` | Edit a reading |
| `DELETE /api/readings/:id` | Delete a reading |
| `GET /api/reports/daily?date=2026-10-15` | The selected date |
| `GET /api/reports/month-to-date?date=2026-10-15` | From the 1st of the month to the selected date |
| `GET /api/reports/monthly?date=2026-10-15` | The whole month before the selected date |

`/me`, the readings and the reports need a login. The slots are `morning_fasting`, `after_breakfast`, `after_lunch` and `after_dinner`.

Every error has the same shape. `field` is `null` when no field is to blame.

```json
{ "error": { "field": "value", "message": "Value must be between 40 and 600 mg/dl." } }
```

## How it is built

The client is React with Vite, and Recharts draws the charts. The server is Node.js with Express. The database is PostgreSQL.

```text
server/db              tables, setup and demo data
server/src/routes      read the request, call a service, send the answer
server/src/services    business rules and SQL
server/src/middleware  login check and error answers
server/src/utils       dates, validation, login cookie
server/tests           tests for the API, the rules, the dates and the demo data
client/src/pages       one file for each screen
client/src/components  forms, lists, report cards and charts
client/src/context     the logged-in user and today's date
```

Why it is built this way:

- **Plain SQL, no ORM.** There are only three small tables, and the queries are short enough to read.
- **The rules live on the server.** The client shows the server's message beside the field, so the two cannot disagree.
- **The database checks the main rules too.** Two requests at the same moment cannot fill the same slot twice.
- **The login is a JWT in an httpOnly cookie.** Scripts on the page cannot read it. It lasts 7 days, and a log out cancels it on the server too.
- **Every request names the account on the page.** All tabs of a browser share one login. If another tab logged in as someone else, the server refuses the request and the page loads again, so nothing is saved for the wrong person.
- **Guessing is limited.** After 10 failed logins or 20 registrations from one internet address, the server refuses more for 15 minutes.
- **Other websites cannot change anything.** The server refuses such requests, and tells the browser not to keep any answer.
- **A report is one query.** One SQL statement returns the highest, lowest and average together with the readings, so they are from the same moment.
- **Every readings and reports query filters by the logged-in user.** Another user's reading gives 404, the same as one that does not exist.
- **The server decides which day is today.** It uses `APP_TIMEZONE`, which is India by default. A server on UTC would refuse today's date in India until 5:30 in the morning.
- **Dates are text, such as `2026-10-15`.** A JavaScript date can move to the day before in some time zones.
- **One small chart for each slot, not one chart with 4 lines.** After breakfast, lunch and dinner are often close together, so their lines would cover each other. All 4 charts use the same scale, so you can compare them.

[PLAN.md](PLAN.md) has the build plan. [CLAUDE.md](CLAUDE.md) has the project rules and every error message.

## Notes

### Assumptions

The brief left some choices open. These are the main ones. [PLAN.md](PLAN.md#decisions-and-assumptions) has the full list.

- After you register, you go to the Login page. You are not logged in automatically.
- Readings are whole numbers, so 95.5 is refused.
- On a day with 4 readings, a new one gets "You can add only 4 readings per day." This check comes before the check for a used slot. Otherwise nobody would ever see it, because there are only 4 slots.
- A report needs a date, and the date cannot be in the future.
- An average exactly halfway is rounded up: 100.25 becomes 100.3.
- A day without a reading is a gap in the chart, never 0.
- A password needs at least 8 characters and at most 72 bytes, because bcrypt ignores the rest.
- Everyone shares one time zone, `APP_TIMEZONE`.
- The app gives no medical advice and does not call a reading high or low.

### Known limits

- It is made to run on your own computer. There is no production setup.
- With `NODE_ENV=production`, the server refuses the example `JWT_SECRET` and any shorter than 32 characters. It cannot tell if a long one is easy to guess.
- The demo password is public, so `db:seed` refuses `NODE_ENV=production` and a database on another computer. It cannot recognise a real database behind a tunnel on `localhost`.
- The login limit counts in the memory of one server, for each internet address. A restart clears it, people behind one address share it, and someone with many addresses can try more often.
- Behind a proxy or a hosting service, `TRUST_PROXY` must be the number of proxies. Otherwise all visitors share one limit.
- One browser holds one login. A log in or log out in one window reloads the others, and an open form there is lost.
- `db:setup` creates missing tables. It never changes a table that already exists.
- If one user sends several edits at the same instant, one can fail with "Something went wrong. Please try again." Nothing wrong is saved.
- After 10 seconds without an answer, the client shows a message. A save may have arrived all the same. You can try again: the same slot cannot be filled twice.
- It was not tested in Firefox or Safari, or on macOS or Windows.

### With more time

- Automated tests for the client, and one browser test of the whole flow
- Pages for long lists in the API
- A time zone for each user

### AI tools used

Claude Code, by Anthropic, was used to plan, write, test and review the code, in small steps with pull requests. Lucky Verma set the rules in `CLAUDE.md`, approved the plan and made the product decisions.
