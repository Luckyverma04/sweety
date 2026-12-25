# Sweety: project guide for Claude Code

Read this file first, then `PLAN.md`. This file holds the summary and the rules. `PLAN.md` holds the phases and the progress table.

## What this project is

Sweety is a small web app where a diabetes patient records up to 4 blood glucose readings a day and views daily, month-to-date and monthly reports. A server can also have one owner, who has a Control Center at `/owner` to run the site.

It is a take-home assignment for Kenpath. Choose simple, readable code over clever code.

## Which model does what

| Work | Model |
| --- | --- |
| Planning a phase | An Opus 5.6 subagent |
| Writing code, tests and docs | Sonnet 5.6 |
| Reviewing a finished phase | A new Opus 5.6 subagent |

If a model is not available, tell Lucky.

## How to work

Build Phases 0 to 8 without stopping between them. Plans, normal pushes, pull requests and merges do not need approval. Do the Phase 9 chart and `docker-compose.yml` only if every required test passes. Phase 10 is Lucky's.

For each phase:

1. **Plan:** Opus lists the files, the order of work, the tests and any risk.
2. **Branch:** create one, such as `phase-1-database`.
3. **Build:** work in small commits and run the tests after each step.
4. **Check:** run the phase's Check from `PLAN.md` and keep the real output. Never say something passes without running it.
5. **Update:** tick the task boxes and update the progress table in `PLAN.md`. This is the last commit of the branch, so nothing is committed straight to `main`.
6. **Review:** open a pull request. Opus reviews it against `PLAN.md`, the brief, security and the tests, then says MERGE or FIX.
7. **Fix:** on FIX, fix it and review again. After 3 failed reviews, ask Lucky.
8. **Merge:** on MERGE, use a merge commit, never squash.
9. **Report:** send Lucky an update, then start the next phase.

Never merge with failing tests. Never remove or weaken a test to make it pass.

**Ask Lucky only for:**

- a login, permission or secret that is missing
- anything that costs money
- a force push, or deleting a repo, branch history or data that is not test data
- changing or dropping a required feature
- being stuck after 3 real attempts

While waiting, continue with work that does not depend on the answer. Never put passwords, tokens or `.env` values in messages, commits or pull requests.

## Stack

- **Client:** React with Vite, React Router, Recharts for the charts, Tailwind CSS, Radix UI for dialogs and menus, Lucide icons, and the Atkinson Hyperlegible Next font, bundled with the app
- **Server:** Node.js, Express, `pg` with plain SQL (no ORM), bcrypt, jsonwebtoken, cookie-parser, dotenv, helmet, express-rate-limit
- **Database:** PostgreSQL
- **Tests:** Vitest and Supertest for the server, Vitest and Testing Library for the client, Playwright and axe for the whole app in a browser
- **Language:** JavaScript with ES modules, no TypeScript

Do not add any other package, except the ones named in `PLAN.md`.

## Rules that must not break

**Validation messages.** Use these exact words. The checks run in the order in Phase 3 of `PLAN.md`, not in the order of this table:

| Rule | Status | Field | Message |
| --- | --- | --- | --- |
| Value is missing | 400 | `value` | Please enter a glucose value. |
| Not a whole number, such as 95.5 or text | 400 | `value` | Value must be a whole number between 40 and 600 mg/dl. |
| Whole number outside 40 to 600 | 400 | `value` | Value must be between 40 and 600 mg/dl. |
| Slot is not one of the 4 allowed | 400 | `slot` | Please choose a valid slot. |
| Date is not a real date | 400 | `date` | Please enter a valid date. |
| Slot already used that day | 409 | `slot` | You already have an After lunch reading for this date. |
| Day already has 4 readings | 409 | `date` | You can add only 4 readings per day. |
| Date is after today | 400 | `date` | Date cannot be in the future. |
| No such reading, or another user's | 404 | `null` | This reading does not exist. |

A value is missing when it is `null`, `undefined` or an empty string. The number 0 is not missing, so it gets the 40 to 600 message.

In the slot message, use the real slot name and the right article: "an After dinner", "a Morning (fasting)".

**Slots.** Stored value and label:

| Stored | Label |
| --- | --- |
| `morning_fasting` | Morning (fasting) |
| `after_breakfast` | After breakfast |
| `after_lunch` | After lunch |
| `after_dinner` | After dinner |

**Security**

- Hash passwords with bcrypt. Never store, log or return a plain password or `password_hash`.
- Keep the JWT in an httpOnly cookie, not in localStorage.
- The JWT and its cookie both last 7 days. Log out cancels the JWT on the server too, in `cancelled_logins`.
- Return 401 when the logged-in user no longer exists.
- Take the user from `req.userId` only, never from the request body or URL.
- A request that changes data is never sent again by itself. Only the first `GET /api/auth/me` of a visit is repeated, while a hosted server wakes up.
- The client sends every request through `api.js` (events too, with `sendEvent`), which names the account on the page in `X-Account-Id`. The server uses it only to refuse a request, never to choose the user.
- Refuse a request that changes something when another website sends it. Never let an answer be cached. `APP_URL` is only for an old browser behind a rewrite: its `Origin` may be exactly that address. It never overrules `Sec-Fetch-Site`.
- Limit failed logins, and registration tries (also refused ones), for each internet address. Wrong codes count with the logins, as does a login that sends a code (202), and requests for a password reset with the registrations. The tests set high limits in `vitest.config.js`.
- Never add the demo user to a production database or one on another computer, unless `ALLOW_DEMO_SEED=true`.
- Every readings and reports query must filter by `user_id`.
- With `EMAIL_VERIFICATION=true`, nobody becomes a user or is logged in without the right code, also when an email cannot be sent.
- Store only the keyed hash of a code. Never log or return a code, the Brevo key or the address of an email.
- With `EMAIL_VERIFICATION=true`, no answer, status or waiting time may tell if an address has an account.
- An email never says what Sweety is for, and never holds a reading, a name or other text that a person typed.
- Tests never send an email. They use `server/tests/fakeBrevo.js`.
- Use `$1, $2` parameters in all SQL.
- Never commit `.env` or a real secret.

**Owner Control Center**

- One owner at most. Only `npm run owner` makes, moves or removes it. The roles are `OWNER_ADMIN` and `USER`.
- Every admin address is in `routes/admin.js`, in one router: not the owner gets 404, then the second step, and a change also needs a code from the last 10 minutes. `adminAccess.test.js` checks every route.
- Every change by the owner is written to `audit_log`, which nobody can change for a year.
- The owner never sees a glucose value, the date or slot of a reading, or other health information. No admin code reads `readings`.
- Never store a password, a code, a token, what a person types (except a feedback message, with its digits replaced), an internet address or a device fingerprint.
- Usage is counted only after the person said yes. A No deletes at once what was counted.
- Without an owner nothing is asked and nothing is stored.
- Events are written in the background and never slow or fail a request.
- Users do not download the console's code: `owner/` is loaded only when `/owner` is opened.
- The privacy page (`PrivacyFacts.jsx`) must stay true for the code. Change it with what it describes.

**Dates**

- Handle reading dates as `YYYY-MM-DD` text everywhere.
- Set `types.setTypeParser(1082, v => v)` so `pg` does not turn DATE into a JavaScript Date.
- Work out "today" in the person's own saved time zone (chosen under reminders in Settings), or else in `APP_TIMEZONE` (default `Asia/Kolkata`). Never use the server's own time zone.
- The server sends today in the `/api/auth/me` response. The client uses that date and never works out "today" itself.
- The Monthly report is the whole month **before** the selected date.

**Errors.** Every error response from the API has this shape:

```json
{ "error": { "field": "value", "message": "Value must be between 40 and 600 mg/dl." } }
```

`field` is `null` when no field is to blame.

**Sign up, login and general messages.** Use these exact words:

| Case | Status | Field | Message |
| --- | --- | --- | --- |
| Name missing | 400 | `name` | Please enter your name. |
| Name over 100 characters | 400 | `name` | Name must be 100 characters or fewer. |
| Email missing | 400 | `email` | Please enter your email. |
| Email over 255 characters | 400 | `email` | Email must be 255 characters or fewer. |
| Email format is wrong | 400 | `email` | Please enter a valid email. |
| Password missing | 400 | `password` | Please enter your password. |
| Password under 8 characters | 400 | `password` | Password must be at least 8 characters. |
| Password over 72 bytes | 400 | `password` | Password must be 72 characters or fewer. Emoji and accents count as more than one. |
| Email already used, only with `EMAIL_VERIFICATION=false` | 409 | `email` | This email is already registered. |
| Wrong email or password, also a password over 72 bytes | 401 | `null` | Invalid email or password. |
| Code is missing or is not 6 digits | 400 | `code` | Please enter the 6 digits from the email. |
| Code is wrong, used, too old or tried too often | 400 | `code` | This code is wrong or has expired. Check it, or send a new one. |
| Email for a new account cannot be sent | 502 | `null` | The email could not be sent. Please try again in a few minutes. |
| Forgotten password with `EMAIL_VERIFICATION=false` | 503 | `null` | This server does not send emails, so it cannot reset a password. |
| Too many failed logins, wrong codes, registrations or forgotten passwords | 429 | `null` | Too many attempts. Please try again in a few minutes. |
| Not logged in | 401 | `null` | Please log in to continue. |
| The page shows another account than the one logged in | 409 | `null` | Another account is logged in now. Please reload the page. |
| Another website sent the request | 403 | `null` | This request came from another website. |
| Body cannot be read | 400 (415 for an unknown encoding) | `null` | The request could not be read. Please send valid JSON. |
| Body over 100 KB | 413 | `null` | This request is too large. Please send less and try again. |
| Unknown address | 404 | `null` | This address does not exist. |
| Any other error | 500 | `null` | Something went wrong. Please try again. |
| Registration, or finishing one, while the owner has closed new accounts | 403 | `null` | New accounts are closed at the moment. |
| Account disabled by the owner, after the right password | 403 | `null` | This account is disabled. Please contact the owner of this site. |
| The owner deletes their own account | 403 | `null` | The owner’s account can only be deleted after `npm run owner`. |
| An event that is not in the list | 400 | `null` | This is not an event. |
| Answer to the usage question is not yes or no | 400 | `share` | Please choose yes or no. |
| Feedback without a topic | 400 | `topic` | Please choose a topic. |
| Feedback without a message | 400 | `message` | Please write a message. |
| Feedback over 1,000 characters | 400 | `message` | Message must be 1,000 characters or fewer. |
| Sixth message of one day | 429 | `null` | Too many messages today. Please try again tomorrow. |
| Account deletion with a wrong password | 400 | `password` | This password is wrong. |
| Owner: wrong password or code on opening the console | 400 | `null` | The password or the code is wrong. |
| Owner: wrong or used code when confirming | 400 | `null` | That code is wrong or was used already. |
| Owner: the second step is missing | 403 | `login` | Please confirm that it is you. |
| Owner: a change needs a newer code | 403 | `code` | Please enter a new code. |
| Owner: a session that does not exist | 404 | `null` | This session does not exist. |
| Owner: a setting value that is not allowed | 400 | `null` | This setting cannot have that value. |
| Owner: a message or person that does not exist | 404 | `null` | This message does not exist. / This person does not exist. |
| Owner: a message is marked without yes or no | 400 | `done` | Please say if it is done. |
| Server cannot be reached (shown by the client) | none | `null` | Cannot reach the server. Please try again in a moment. |
| No answer within 10 seconds (shown by the client) | none | `null` | The server took too long to answer. Please try again. |
| First answer of a visit takes over 4 seconds (shown by the client, while it waits) | none | none | The server is waking up. This can take a minute. |

The client loads the page again on a 409 without a field, so no other error may use that.

## User interface

- Use only the colours in `client/src/index.css`. Each has a light and a dark value. Only the pictures in `client/src/art` and `components/sky` have colours of their own, never used for text, buttons or values.
- Never judge a reading by a colour or a word. Slots differ by icon, name, place and the picture of their hour, never by their value.
- At most one `.sky-frame` on a page: its `view-transition-name` must be unique.
- Pictures are decoration: show them with `Scene`, with no text of their own. A file in `client/src/art` is found by its name; `<name>-night` is its night. A slot picture stays under 25 kB, a page picture under 45 kB, the world under 90 kB (40 kB for phones).
- One clock changes day and night: the `--sky` value. No second timer, and no theme by the hour.
- Surfaces are `tile` (nearly opaque) or `glass` (translucent, only for the nav and boxes on the hero, at most 3 on a page).
- The usual time of each slot is in `slotTimes.js`. It never blocks a slot.
- Nothing moves in a loop, except while something loads or is sent.
- The running app asks no other site for fonts, images or icons.
- The space on the sides of a button goes into the second argument of `buttonClass`, not beside it.
- While data loads, a page shows its shape with `Skeleton`, and says "Loading…" once for screen readers. Nothing may jump when the data arrives.
- A report draws a chart only when it is near the screen (`WhenNear`). Until then its text alternative stays.

## Code style

- Routes stay thin: read the request, call a service, send the response.
- Business rules and app SQL go in `server/src/services`. Setup and seed SQL lives in `server/db`.
- Range, slot, date-format and date-range logic are plain functions with no database access, so they are easy to test.
- Use clear names and short functions. Comment only to explain why, not what.
- Leave no unused code or `console.log` lines.

## Git

- Commit each working step with a clear message, such as `feat: add reading validation`.
- The commit author is Lucky Verma, with the GitHub no-reply address. Keep the `Co-Authored-By: Claude` line and leave out the session link.
- Never squash the work into one commit, and never change commit dates.
- Run the tests before every push.
- Never commit straight to `main` after Phase 0. Merge pull requests with a merge commit.
- Ask before any force push.

## Out of scope

Do not add medical advice, diagnosis, or "high" and "low" health labels. Do not build Redis, BullMQ or the doctor role unless Lucky asks.

## Commands

Create these scripts during Phases 0 and 1, and keep this list correct.

| Where | Command | Purpose |
| --- | --- | --- |
| `server` | `npm run dev` | Start the API on port 4000 |
| `server` | `npm start` | Start the API as a host does, without watching the files |
| `server` | `npm run dev:fake-email` | Start the API with email codes, and show the emails on port 4025 in place of sending them |
| `server` | `npm run db:setup` | Create the tables, and add what is new to an older database |
| `server` | `npm run db:seed` | Create the demo user and readings |
| `server` | `npm run owner` | Make, change or remove the owner. Asks for everything |
| `server` | `npm run demo:owner` | Start the API with an invented owner and invented people, on a database whose name ends in `_demo` |
| `server` | `npm test` | Run the tests on the test database |
| `client` | `npm run dev` | Start React |
| `client` | `npm run build` | Check that the client builds |
| `client` | `npm run lint` | Lint the client |
| `client` | `npm test` | Run the client tests |
| `e2e` | `npm test` | Run the browser tests. Ports 4000 and 5173 must be free |

## Test rules

- Server and browser tests use only the database in `TEST_DATABASE_URL`, and cannot run at the same time. Browser tests never use a server that is already running.
- Client tests fake only the network, never our own files. Find things by role and name, as a person would.
- Every browser test registers its own user with a new `example.com` address, and changes nothing of the demo user.
- Wait for what the page shows, never for a fixed time.

## If something is unclear

Choose the simplest reading of the brief, write it under Notes in the README, and continue. Ask Lucky only when the choice changes a required feature.
