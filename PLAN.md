# Sweety: build plan

Rules and summary are in `CLAUDE.md`. Finish each phase and its Check before starting the next one.

## Progress

Status is one of: Not started, In progress, Done.

| Phase | What we build | Finished when | Status |
| --- | --- | --- | --- |
| 0 | Repo, folders, tools | Server and client both start | Done |
| 1 | Database and seed data | Demo user and readings are in PostgreSQL | Done |
| 2 | Sign up and login API | Only a logged-in user gets their profile | Done |
| 3 | Readings API | All validation rules return the right message | Done |
| 4 | Reports API | All 3 date ranges are correct | Done |
| 5 | React setup, sign up and login pages | Login works and survives a refresh | Done |
| 6 | Readings screen | Add, view, edit and delete work in the browser | Done |
| 7 | Reports screen | All 3 reports and the empty state show | Done |
| 8 | README, screenshots, clean-install test | A fresh clone runs using only the README | Done |
| 9 | Bonus: chart and Docker | Both work, and required parts still pass every test | Done |
| 10 | Submit | Reply sent to Kenpath | Not started |
| Final polish | Security fixes, new design, client and browser tests, CI workflow | All tests, lint, build, audit and the clean-install test pass | Done |
| Second part | Email codes and password reset, performance measurements and preparation for hosting | All three are built, tested and documented | Done |
| Control Center | One owner, a second login step and 13 pages to run the site, with consent for usage counting | All suites pass, not-owners get 404, the privacy page matches the code | Done |

## The brief from Kenpath

**1. Sign up and log in**

- Register with name, email and password, then log in.
- Passwords are hashed with bcrypt.
- A user sees only their own readings.

**2. Readings: add, view, edit, delete**

- Each reading has a date, a slot and a value in mg/dl.
- The slots are Morning (fasting), After breakfast, After lunch and After dinner.
- The UI shows a clear message when a validation rule fails. The rules and exact messages are in `CLAUDE.md`.

**3. Reports**

- Each report shows the highest, lowest and average (1 decimal), and the number of readings.
- Daily covers the selected date and lists each reading with its slot.
- Month-to-date covers the 1st of the month to the selected date.
- Monthly covers the whole previous month.
- With no readings, show a friendly empty state.

**4. Submission**

- Public GitHub repo with regular commits.
- README: install, database setup, how to run the server, client and tests, and a Notes section.
- `.env.example` listing every variable, with no real secrets.
- Seed script with a demo user and sample readings.
- Screenshots, or a 2 to 3 minute screen recording.

## Decisions and assumptions

The README has the main ones under Notes.

| Topic | Decision | Why |
| --- | --- | --- |
| Database access | Plain SQL through `pg` | Five small tables, so an ORM is not needed |
| Login session | JWT in an httpOnly cookie | Page scripts cannot read the token |
| Length of a login | The JWT and cookie last 7 days | No need to log in every day |
| After registering | Go to the Login page with a success message | The brief says register, then log in |
| Today's date | The server works it out in `APP_TIMEZONE` and sends it to the client | A server on UTC would reject today's date in India before 5:30 AM |
| Missing value | `null`, `undefined` and an empty string are missing; 0 is not | 0 is a number, but outside 40 to 600 |
| 4 readings a day | Check the daily count first, then the duplicate slot | With only 4 slots, a full day would otherwise always show the duplicate message |
| Decimals such as 95.5 | Rejected with a message that asks for a whole number | 95.5 is between 40 and 600, so the other message would not help |
| Report date | Required, and cannot be in the future | Same rule as readings |
| Numbers of a report | One SQL statement returns them together with the readings | A reading saved between two queries would be in only one of them |
| Average exactly halfway | Rounded up in SQL, so 100.25 becomes 100.3 | JavaScript rounds some halves down |
| Another user's reading | Return 404 | Does not reveal that the reading exists |
| Listing one date | A future `?date=` is rejected | Every date in the API follows one rule |
| Editing a missing reading | 404 comes before the validation errors | No change to the form can fix a missing reading |
| Years before 1000 | Rejected as not a real date | PostgreSQL has no year 0, and a date picker sends `0202` while 2026 is typed |
| Password | At least 8 characters and at most 72 bytes. At login, a longer one is a wrong password | bcrypt ignores anything after 72 bytes, so it would accept a longer password that starts with the right one |
| Logout | Clears the cookie and cancels its token, in a small table that forgets a token when it would expire anyway | A copied token must stop working. Other devices stay logged in |
| Login limit | 10 failed logins and 20 tries to register (also refused ones) for each internet address in 15 minutes, counted in memory. A wrong code, and a login that sends a code, count as failed logins. Both can be changed in `.env` | Stops guessing without an extra service such as Redis |
| Requests from other websites | Refused when they would change something: first by `Sec-Fetch-Site`, and in old browsers by `Origin`, which must have the server's own host or be exactly `APP_URL`. An `Origin` that is exactly in `FRONTEND_URL` is accepted | The cookie is `SameSite=Lax` behind one address, but any website could still log a person out. With `FRONTEND_URL` it is `SameSite=None; Secure; Partitioned`, and this check and the partition stop forged requests |
| Open tabs and windows | A log in or log out reloads the others, and returning to a tab asks `/me` again. Every request also names the account on the page, and the server refuses it when the cookie belongs to another | No tab keeps showing another account, or yesterday's date after midnight. The message to other tabs can be late or lost, and then the server still saves nothing for the wrong account |
| Start page | The Dashboard: the 4 slots of one day, the 14 days up to it, and links to the reports. One request brings all 14 days | The day's readings can be added at once, and the parts of the page cannot disagree |
| Date on the Dashboard, Readings and Reports pages | Kept in the address as `?date=`; today is left out | A refresh keeps the day, and other pages can link to a date |
| Add, edit and delete | In dialogs, not in a form on the page or the browser's `confirm()`. A dialog cannot be closed while it saves | The day stays in view, and closing would hide whether the reading was saved |
| Dialogs and menus | Radix UI | Keeping the focus inside, Escape and arrow keys are easy to get wrong |
| Styles and colours | Tailwind CSS. Each colour is written once, as `light-dark(light, dark)` | One list of colours serves both themes |
| Theme | Light, dark or as the device, kept in `localStorage`. `public/theme.js` sets it before the page is drawn | No server setting is needed, and the wrong colours never show first |
| Font | Atkinson Hyperlegible Next, bundled with the app | Made for people with low vision, and nothing is asked from another site |
| Saved and deleted messages | A small toast of our own, not a package | It is one short component |
| Animation | CSS only, without an animation package. It is off when the device asks for less movement | CSS is enough, and counting numbers up would show readings that never existed |
| Pictures | Our own SVG and CSS: one valley with a sun and a moon, and a small picture for each slot | No package, nothing from another site, and no picture depends on a value |
| Change of theme | One CSS number moves the sun and colours the valley in 2.4 seconds. The rest of the page cross-fades in 0.4 seconds with a View Transition | No click reaches the page during that fade, so it is short. A browser without View Transitions changes the page at once |
| Greeting | By the hour in `APP_TIMEZONE`, which `/me` sends | The same clock as "today" |
| CSV | Made in the browser from the readings of the report | Every request to the API goes through `api.js`, which a link to a file would not |
| Report type and date | Kept in the address, as in `/reports/monthly?date=2026-10-15` | A refresh and Back keep the report |
| Link in an empty report | Goes to the last day of the period, so for Monthly the last day of that month | A reading on the selected date would not count in the Monthly report |
| Email already used | Without email codes, Register says so. With them, the page is the same for every address, and the owner gets an email | Without emails, the user needs to know why sign up failed, although it shows that the email has an account |
| Email codes | Off by default. `EMAIL_VERIFICATION=true` turns them on, and in production one of the two must be written out | The app of the brief runs without a Brevo account, and nobody turns the codes off by forgetting them |
| Accounts that wait for a code | In their own table, `registrations`. They move to `users` after the right code | `users` has only finished accounts, so older accounts and the demo user need no change |
| Finishing an account | Needs the code and the password together | A stranger could register the address again just before, and the code would accept the stranger's password |
| A code | 6 random digits for 5 minutes, 5 attempts, used once. The database has only an HMAC of it | There are only a million codes, so a plain hash could be turned back at once |
| Counting attempts | One `UPDATE` counts, compares and empties the code | Requests at the same moment cannot get extra attempts or use a code twice |
| Emails to one address | One a minute, and after 5 in a row one an hour, for each purpose | Nobody can fill the inbox of someone else |
| Email cannot be sent | A new account gets an error and can try again at once. The try still counts towards the 5 emails in a row. For a forgotten password it is only in the server's log | Only an address with an account gets a reset email, so an error would tell who has one |
| New password by email | Ends all logins, with a number in `users` that is also in the token. Then log in again | Someone who knew the old password must be out. A number needs no clock |
| Words in an email | Never what Sweety is for, and nothing that a person typed | Others can see an inbox, and anyone can register an address with an advertisement as the name |
| Brevo key | Refused at start if it has a space, a line break or another such character | `fetch` quotes such a value in its error message, which goes to the log |
| Month chart | In the Month-to-date and Monthly reports, one small line chart for each slot, all on the same scale | After breakfast, lunch and dinner lie close together, so 4 lines in one chart would cover each other |
| A day without a reading | A gap in the line, never 0 | Nobody measured 0 |
| No answer from the server | After 10 seconds there is a message. A request that changes data is never sent again by itself | The save may have arrived. Trying again by hand is safe, because the same slot cannot be filled twice |
| A server that is waking up | Only the first `GET /api/auth/me` of a visit waits: 35 seconds a try, 2 between tries, and it gives up 90 seconds after the start. After 4 seconds it says "The server is waking up. This can take a minute." A timeout or a page in place of an answer counts as waking, but not a 502 or a refused connection | A free hosted server needs about a minute, and reading changes nothing. A server that is really away must still show its error at once |
| Database connections | The pool keeps an unused one for 60 seconds. It gives up on connecting, or on one query, after 8 seconds, and throws that connection away. `db:setup` may take 5 minutes | Opening one costs several round trips. 8 seconds is less than the client's 10. A database can go silent on an open connection too |
| Who is logged in | One query checks the login and reads the person | One round trip less for `/me` |
| Charts of a report | Drawn when they come near the screen | There are 4, and a slow phone freezes while it draws them |
| While data loads | Grey shapes of the page, after 200 ms, with one "Loading…" for screen readers | The page does not look empty or jump |
| Hosting | Amplify Gen 3 and Render are two addresses: the client is built with `VITE_API_URL`, and the server allows `FRONTEND_URL` by CORS. One address, with a rewrite, still works | Gen 3 cannot pass `/api` on. Safari before 26.2 needs the one address. Steps in `docs/deployment.md` |
| Demo user | `db:seed` refuses `NODE_ENV=production` and a database on another computer, unless `ALLOW_DEMO_SEED=true` | Its password is public |
| The chart's file does not load | The numbers stay, with a message in place of the chart | A report with health data must not turn into an empty page |

## Packages

The server's packages are listed in `CLAUDE.md`. The client uses these:

| Package | Why |
| --- | --- |
| react, react-dom, react-router-dom | The pages and their addresses |
| recharts | The charts |
| tailwindcss, @tailwindcss/vite | Styles beside the markup |
| radix-ui | Dialogs and menus |
| lucide-react | Icons |
| @fontsource-variable/atkinson-hyperlegible-next | The bundled font |

The buttons and dialogs follow shadcn/ui (MIT). 21st.dev was used for ideas only. The licences are in `client/THIRD_PARTY.md`.

The tests use these, as dev packages:

| Where | Packages | Why |
| --- | --- | --- |
| `server` | vitest, supertest | Tests of the API and the rules |
| `client` | vitest, jsdom, @testing-library/react, /dom, /user-event and /jest-dom | Tests of parts of the client, without a browser |
| `e2e` | @playwright/test, @axe-core/playwright | Tests of the whole app in Chromium, with accessibility checks |

## Folder structure

```text
sweety/
  CLAUDE.md
  PLAN.md
  README.md
  .gitignore
  docker-compose.yml    PostgreSQL for people with Docker
  .github/workflows/ci.yml    server, client and browser tests for every pull request
  docs/screenshots/
  docs/demo-script.md   what to show and say in a short recording
  docs/deployment.md    hosting on Amplify, Render, Neon and Brevo
  amplify.yml           how AWS Amplify builds the client
  customHttp.yml        the client's headers on Amplify, also used by vite preview
  server/
    .env.example
    vitest.config.js
    db/schema.sql
    db/createTables.js
    db/createTestDatabase.sql   used by docker-compose.yml only
    db/setup.js
    db/seedDemoUser.js
    db/checkDemoSeed.js   refuses a real database
    db/seed.js
    src/app.js            Express app, no listen()
    src/server.js         starts the app
    src/config.js         reads and checks env variables
    src/db.js             pg pool
    src/middleware/       requireAuth.js, rateLimit.js, refuseOtherSites.js, errorHandler.js
    src/routes/           auth.js, readings.js, reports.js
    src/services/         SQL and business rules: users.js, logins.js, registrations.js,
                          emailCodes.js, passwordReset.js, readings.js, reports.js
    src/emails/           sendEmail.js (Brevo), messages.js (the texts), buildEmail.js (the look)
    src/utils/            dates.js, httpError.js, loginCookie.js,
                          validateUser.js, validateReading.js, slots.js
    tests/                fakeBrevo.js and startWithFakeBrevo.js stand in for Brevo
  client/
    vite.config.js        proxies /api to the server, and sets up the client tests
    THIRD_PARTY.md        sources and licences of borrowed designs and the font
    tests/                client tests, with only the network faked
    public/favicon.svg    the page icon
    public/theme.js       sets the saved theme before the page is drawn
    src/index.css         colours, font, motion and print
    src/theme.js          changes the theme
    src/greeting.js       the words and the place of the sun for an hour
    src/api.js            one fetch helper
    src/slots.js          slot names and icons, in the order of the day
    src/reports.js        the 3 report types
    src/dates.js          date texts and day arithmetic
    src/chartData.js      the days and axis numbers of a chart
    src/downloadCsv.js    saves a report as a CSV file
    src/context/          AuthContext.jsx, useAuth.js
    src/hooks/            useApi.js, useSelectedDate.js, useOnScreen.js, useCodePage.js
    src/pages/            Login, Register, VerifyEmail, ForgotPassword, ResetPassword,
                          Dashboard, Readings, Reports, NotFound
    src/components/       the frame:  Layout, ProtectedRoute, AuthLayout, PageHeader,
                                      Panel, Menu, ThemeMenu, UserMenu, Toast
                          a day:      DayHero, DayReadings, SlotCard, ReadingDialog,
                                      DeleteDialog, DateNav, DatePicker, MonthCalendar
                          a report:   ReportLinks, ReportDetails, SlotCharts, TrendChart,
                                      ChartTip, ChartMissing, Logbook
                          loading:    Skeleton, WhenNear
                          drawings:   SlotNode, Logo
                          fields:     AuthForm, FormField, PasswordField, CodeField, ResendCode,
                                      SubmitButton, TextLink, Modal, ErrorMessage, LoadError,
                                      buttonClass
    src/components/sky/   Sky, Land, Props, stars, SlotPicture, SlotOutlines and sky.css
  e2e/
    playwright.config.js  starts the API on the test database and a build of the client
    tests/                browser tests with emails off
    email-tests/          browser tests with emails on (playwright.email.config.js)
```

## Database

```sql
CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  name          VARCHAR(100) NOT NULL,
  email         VARCHAR(255) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE users ADD COLUMN IF NOT EXISTS password_version INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS readings (
  id           SERIAL PRIMARY KEY,
  user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reading_date DATE NOT NULL,
  slot         VARCHAR(20) NOT NULL CHECK (slot IN
    ('morning_fasting', 'after_breakfast', 'after_lunch', 'after_dinner')),
  value        SMALLINT NOT NULL CHECK (value BETWEEN 40 AND 600),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, reading_date, slot)
);

CREATE TABLE IF NOT EXISTS cancelled_logins (
  login_id   UUID PRIMARY KEY,
  expires_at TIMESTAMPTZ NOT NULL
);

-- The newest code for each address and purpose. code_hash is empty once the code was used. A row can
-- belong to an address that has no account, so the answers for both kinds of address are the same.
CREATE TABLE IF NOT EXISTS email_codes (
  email         VARCHAR(255) NOT NULL,
  purpose       VARCHAR(20) NOT NULL CHECK (purpose IN ('register', 'reset_password')),
  code_hash     TEXT,
  expires_at    TIMESTAMPTZ NOT NULL,
  attempts      INTEGER NOT NULL DEFAULT 0,
  emails_sent   INTEGER NOT NULL DEFAULT 1,
  next_email_at TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (email, purpose)
);

-- People who still have to enter the code from the email. With it, they become a user.
CREATE TABLE IF NOT EXISTS registrations (
  email         VARCHAR(255) PRIMARY KEY,
  name          VARCHAR(100) NOT NULL,
  password_hash TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

The tables of the Control Center are in [server/db/schema.sql](server/db/schema.sql), with a comment on each.

`db:setup` can run again on a database with data: it only adds what is missing. Save emails in lowercase, so the same address cannot register twice.

## API

| Method and path | Purpose | Success | Main errors |
| --- | --- | --- | --- |
| GET /api/health | Check that the server is running | 200 | None |
| POST /api/auth/register | Create account. With email codes: send a code | 201, with codes 202 | 400, 409, 429, 502 |
| POST /api/auth/login | Log in. For an account that waits for its code: send a new one | 200, or 202 | 400, 401, 429, 502 |
| POST /api/auth/verify-email | Finish an account with `email`, `password` and `code`, and log in | 201 | 400, 401, 429 |
| POST /api/auth/forgot-password | Send a code to `email`, if it has an account | 202 | 400, 429, 503 |
| POST /api/auth/reset-password | Change the password with `email`, `code` and `password` | 204 | 400, 429 |
| POST /api/auth/logout | Cancel the login and clear the cookie | 204 | None |
| GET /api/auth/me | Current user and today's date | 200 | 401 |
| GET /api/readings?date=2026-10-15 | List own readings, date optional | 200 | 400, 401 |
| GET /api/readings?from=2026-10-01&to=2026-10-15 | List own readings in a range. Both dates are needed, unless `?date=` is also sent to fill in the missing one | 200 | 400, 401 |
| POST /api/readings | Add a reading | 201 | 400, 401, 409 |
| PUT /api/readings/:id | Edit a reading | 200 | 400, 401, 404, 409 |
| DELETE /api/readings/:id | Delete a reading | 204 | 401, 404 |
| GET /api/reports/daily?date= | Selected date | 200 | 400, 401 |
| GET /api/reports/month-to-date?date= | 1st of the month to the selected date | 200 | 400, 401 |
| GET /api/reports/monthly?date= | Whole previous month | 200 | 400, 401 |

Every address that needs a login also answers 409 when the page shows another account. Every POST, PUT and DELETE answers 403 to another website.

With email codes, a 202 has `{ "resendInSeconds": 60 }`: the time until the next code can be sent. The new messages:

| Case | Status | Field | Message |
| --- | --- | --- | --- |
| Code is missing or is not 6 digits | 400 | `code` | Please enter the 6 digits from the email. |
| Code is wrong, used, too old or tried too often | 400 | `code` | This code is wrong or has expired. Check it, or send a new one. |
| Email for a new account cannot be sent | 502 | `null` | The email could not be sent. Please try again in a few minutes. |
| Forgotten password with emails off | 503 | `null` | This server does not send emails, so it cannot reset a password. |

Each report answers with this shape:

```json
{ "report": { "from": "2026-10-15", "to": "2026-10-15", "highest": 101, "lowest": 100, "average": 100.7, "count": 3,
  "readings": [{ "id": 3, "date": "2026-10-15", "slot": "morning_fasting", "value": 100 }] } }
```

One of the 3 readings is shown. They come newest day first, and each day in slot order. With no readings, `highest`, `lowest` and `average` are `null`, `count` is 0 and `readings` is empty.

---

## Performance and hosting

The second part, after the email codes. The hosting steps are in `docs/deployment.md`. Nothing is deployed.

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

**How it was measured:** API times are the median of 200 calls (60 with the far database, 25 for log in), mean of 2 runs each. Lighthouse 13 is the median of 5 on a simulated phone with slow 4G and a 4 times slower processor. The clicks are the median of 5 with the same processor, mean of 2 runs. The times of single database queries were not measured again: their SQL is unchanged, except that the login check also reads the name and the email.

Not done, because the trials showed no gain or too much code: a second index for reports, loading each page only when opened, our own SVG charts, and a cache.

## Phase 0: Setup

- [x] Check that Node.js (22.12 or newer), PostgreSQL and Git are available
- [x] Use the GitHub repo `Luckyverma04/sweety` and set the commit author
- [x] Add `.gitignore` with `node_modules`, `.env` and `dist`, before the first commit
- [x] In `server`, install `express pg bcrypt jsonwebtoken cookie-parser dotenv`, plus `vitest supertest` as dev packages
- [x] Create `.env.example` with `NODE_ENV`, `PORT`, `DATABASE_URL`, `TEST_DATABASE_URL`, `JWT_SECRET` and `APP_TIMEZONE`
- [x] Make `config.js` stop with a clear message when a required variable is missing. `TEST_DATABASE_URL` is required only when tests run
- [x] Add `GET /api/health`, which returns `{ "ok": true }`, with one test
- [x] Create `client` with `npm create vite@latest client -- --template react`, then install `react-router-dom`
- [x] Proxy `/api` to `http://localhost:4000` in `vite.config.js`, so CORS is not needed
- [x] Push Phase 0 to `main`, then use a branch and a pull request for each phase

**Check:** `/api/health` opens through the client address.

**Commits:** `chore: add project guide and gitignore`, `chore: set up server`, `feat: check environment variables on startup`, `feat: add health endpoint`, `chore: set up client`, `chore: proxy api requests to the server`

## Phase 1: Database and seed data

- [x] Create two databases: `sweety` and `sweety_test`
- [x] Save the two tables in `server/db/schema.sql`
- [x] Write `npm run db:setup`, which runs that file
- [x] Create the pool in `src/db.js`, with the DATE parser from `CLAUDE.md`
- [x] Write `getToday()` in `dates.js`, which works out today in `APP_TIMEZONE`
- [x] Write `npm run db:seed`: a demo user (Demo User, demo@example.com), a full previous month of readings, and this month up to today
- [x] Leave 2 slots empty today, so adding a reading can be shown in the recording
- [x] Make the seed safe to run twice by removing only the old demo user first
- [x] Test setup: apply the schema to `TEST_DATABASE_URL` and empty the tables between tests
- [x] Make the tests refuse to run if `TEST_DATABASE_URL` is missing or uses the same database name as `DATABASE_URL`
- [x] Set `fileParallelism: false` in the Vitest config, because all test files share one database

**Check:** `SELECT count(*) FROM readings;` gives the same number after running the seed twice on the same day.

**Commits:** `feat: add database schema`, `test: set up test database`, `feat: work out today in the app time zone`, `feat: add seed script`

## Phase 2: Sign up and login API

- [x] Register: check name (at most 100 characters), email format (at most 255 characters) and password length, then hash with bcrypt (cost 10)
- [x] Register does not log the user in
- [x] Return 409 when the email is already used
- [x] Login: return "Invalid email or password." for a wrong email or a wrong password
- [x] Set the JWT cookie with `httpOnly`, `sameSite: 'lax'`, and `secure` in production. The JWT and cookie last 7 days
- [x] Write `requireAuth`, which reads the cookie and sets `req.userId`
- [x] Return 401 when the logged-in user no longer exists, for example after the seed runs again
- [x] Add `/me` and `/logout`. `/me` returns the user and `today`
- [x] Add one error handler that returns the shared error shape and hides internal details
- [x] Return 400 for an empty body, with the message for the first missing field, and for broken JSON, with "The request could not be read. Please send valid JSON."
- [x] Tests: register works, duplicate email fails, wrong password gives 401, `/me` without a cookie gives 401, no response contains `password_hash`, a name or email that is too long gives 400, an empty or broken JSON body gives 400, a deleted user gets 401, `/me` returns today in `APP_TIMEZONE`

**Check:** the stored password starts with `$2b$`, and all tests pass.

**Commits:** `feat: add register and login`, `feat: protect routes with auth middleware`, `test: cover auth`

## Phase 3: Readings API

Run the checks in this order and stop at the first failure:

1. Value is missing: `null`, `undefined` or an empty string.
2. Value is not a whole number from 40 to 600.
3. Slot is not one of the 4 allowed: "Please choose a valid slot."
4. Date is not a real date in `YYYY-MM-DD` form: "Please enter a valid date."
5. Date is after today.
6. The day already has 4 readings.
7. The slot is already used that day.

Tasks:

- [x] Put checks 1 to 5 in `validateReading.js`, a plain function that takes `today` as an argument
- [x] Put checks 6 and 7 in the readings service
- [x] When editing, leave the reading itself out of checks 6 and 7
- [x] Catch PostgreSQL error `23505` and return the duplicate message, in case two requests arrive together
- [x] Add `user_id = $n` to every query, including edit and delete
- [x] Return 404 when the id in the URL is not a number, such as `/api/readings/abc`
- [x] Unit tests: `null`, `undefined` and an empty string as a missing value, 0 with the 40 to 600 message, 39, 40, 600, 601, 95.5, a future date and an impossible date such as 2026-02-30
- [x] API tests: duplicate slot, 5th reading, editing without changing the slot, moving a reading to a full day, another user's reading giving 404, an id that is not a number giving 404, and an empty body giving 400

**Check:** every rule returns its exact message.

**Commits:** `feat: add reading validation`, `feat: add readings CRUD`, `test: cover reading rules`

## Phase 4: Reports API

- [x] Write `getReportRange(type, date)` in `dates.js`, returning `from` and `to`
- [x] Use one query for all 3 reports: `MAX(value)`, `MIN(value)`, `ROUND(AVG(value), 1)`, `COUNT(*)`
- [x] Convert the average and count with `Number()`, because `pg` returns them as text. Keep an average of `null` as it is, because `Number(null)` is 0
- [x] Return 400 with "Please enter a valid date." when `date` is missing or not a real date, and "Date cannot be in the future." when it is after today
- [x] For the daily report, also return the readings in slot order, not alphabetical order
- [x] With no readings, return `count: 0` and `null` for the other three
- [x] Tests: use every range below, an average that needs rounding, an empty report, a missing date, and proof that another user's readings are not counted

| Report | Selected date | From | To |
| --- | --- | --- | --- |
| Daily | 15 Oct 2026 | 15 Oct 2026 | 15 Oct 2026 |
| Month-to-date | 15 Oct 2026 | 1 Oct 2026 | 15 Oct 2026 |
| Monthly | 15 Oct 2026 | 1 Sep 2026 | 30 Sep 2026 |
| Monthly, new year | 10 Jan 2026 | 1 Dec 2025 | 31 Dec 2025 |
| Monthly, leap year | 5 Mar 2024 | 1 Feb 2024 | 29 Feb 2024 |

**Check:** readings of 100, 101 and 101 give an average of 100.7.

**Commits:** `feat: add report date ranges`, `feat: add reports API`, `test: cover reports`

## Phase 5: React setup and login

- [x] Write one `api.js` helper that sends JSON and throws the server's error message and field
- [x] Create `AuthContext`, which calls `/api/auth/me` when the app loads and after login, and keeps the user and `today`
- [x] Build the Register and Login pages with a message under each field
- [x] Put `noValidate` on every form, so the server's message shows and not the browser's own
- [x] After registering, go to Login and show a success message
- [x] Protect the Readings and Reports pages; send logged-out users to Login
- [x] Add a header with the user's name, links and a Log out button
- [x] Disable the submit button while a request is running

**Check:** register, refresh, log out and log in again all work.

**Commits:** `feat: add auth pages`, `feat: add protected routes`

## Phase 6: Readings screen

- [x] Date picker, with `today` from `/api/auth/me` as the default and the latest allowed date. Do not set the time zone in the client
- [x] Show all 4 slots for that day, each with its value or an Add button
- [x] Use the same form for add and edit, with date, slot and value
- [x] Put `noValidate` on the form, and send an empty value as `null`, because `Number('')` is 0
- [x] Show the server's exact message beside the field that failed
- [x] Ask for confirmation before deleting
- [x] Handle loading, network errors and a day with no readings
- [x] Label every input, and check the page at phone width

**Check:** trigger each validation message in the browser. For the 4-per-day and duplicate-slot rules, edit a reading's date or slot. "Please choose a valid slot." cannot happen with a select, so the Phase 3 tests cover it.

**Commits:** `feat: show daily readings`, `feat: add and edit readings`, `feat: delete readings`

## Phase 7: Reports screen

- [x] One date picker and 3 tabs: Daily, Month-to-date and Monthly
- [x] Always show the date range, such as "1 Sep 2026 – 30 Sep 2026", so it is clear that Monthly means last month
- [x] 4 cards: highest, lowest, average and number of readings
- [x] For Daily, list each reading with its slot
- [x] Empty state: "No readings for this period yet.", with a link to add one
- [x] Show the average with 1 decimal, so 110 appears as 110.0

**Check:** compare one report with a calculation done by hand from the seed data.

**Commits:** `feat: add reports page`, `feat: add empty state for reports`

## Phase 8: README and clean-install test

- [x] README: what the app does, install steps, database setup, and how to run the server, client and tests
- [x] Add the demo login, an API summary and screenshots
- [x] Notes: assumptions, what could be improved with more time, and the AI tools used
- [x] Remove unused code and `console.log` lines
- [x] Clone the repo into a new folder and follow only the README; fix every step that fails
- [ ] Lucky records a 2 to 3 minute video: log in, add, trigger an error, edit, delete, then the 3 reports (Lucky; optional, because the brief accepts screenshots instead)

**Check:** the fresh clone runs and all tests pass.

**Commits:** `docs: add README and screenshots`, `refactor: clean up`

## Phase 9: Bonus (optional)

Start only when Phase 8 is done. Lucky chose the first two:

- [x] Line chart of the month's readings, with Recharts, in the Month-to-date and Monthly reports
- [x] `docker-compose.yml` that starts PostgreSQL

**Check:** the points in the charts are the readings in the database, also with gaps, and the README's Docker way gives a working app.

**Commits:** `feat: list readings by date range`, `feat: add a chart of the month's readings`, `chore: start PostgreSQL with docker compose`

Left open on purpose:

- [ ] Pagination: `GET /api/readings?page=1&limit=20`
- [x] React Testing Library tests for the reading form (done in the final polish)

## Phase 10: Submit

Lucky does this himself, by replying to Kenpath's email.

- [ ] The repo is public and opens in a private browser window
- [ ] The history shows regular commits
- [ ] No `.env` file or real secret is anywhere in the history
- [ ] `.env.example` lists every variable
- [ ] The seed script creates the demo user and readings
- [ ] README has setup, run, test and Notes sections
- [ ] Screenshots or the recording open without asking for access
- [ ] The reply is in the same email thread, with the GitHub link and the screenshots or recording
