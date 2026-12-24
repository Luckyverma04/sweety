# Sweety: project guide for Claude Code

Read this file first, then `PLAN.md`. This file holds the summary and the rules. `PLAN.md` holds the phases and the progress table.

## What this project is

Sweety is a small web app where a diabetes patient records up to 4 blood glucose readings a day and views daily, month-to-date and monthly reports.

It is a take-home assignment for Kenpath. Choose simple, readable code over clever code. A simple UI is fine.

## Which model does what

| Work | Model | Mode |
| --- | --- | --- |
| Thinking, planning a phase, reviewing a finished phase | Opus 5.6 | Plan mode |
| Writing code, tests and docs | Sonnet 5.6 | Normal mode |

You cannot change the model from this file. If the current model is wrong for the step, say so in one line and ask Lucky to switch.

## How to work

1. Find the first unfinished phase in the progress table in `PLAN.md`.
2. **Plan (Opus 5.6, plan mode):** list the files to create or change, the order of work, the tests, and any risk. Wait for approval.
3. **Build (Sonnet 5.6):** follow the approved plan in small steps. Run the tests after each step and commit each working step.
4. **Check:** run the phase's Check from `PLAN.md`. Show the real output. Never say something passes without running it.
5. **Update** the phase's task boxes and the progress table in `PLAN.md`.
6. **Explain and stop:** explain what was built in simple English, then stop. Start the next phase only when Lucky says so.

Do one phase at a time. Do not start bonus work before Phase 8 is finished.

## Stack

- **Client:** React with Vite, React Router, plain CSS
- **Server:** Node.js, Express, `pg` with plain SQL (no ORM), bcrypt, jsonwebtoken, cookie-parser, dotenv
- **Database:** PostgreSQL
- **Tests:** Vitest and Supertest
- **Language:** JavaScript with ES modules, no TypeScript

Ask before adding any other package.

## Rules that must not break

**Validation messages.** Use these exact words:

| Rule | Message |
| --- | --- |
| Value is missing | Please enter a glucose value. |
| Not a whole number from 40 to 600 | Value must be between 40 and 600 mg/dl. |
| Slot is not one of the 4 allowed | Please choose a valid slot. |
| Date is not a real date | Please enter a valid date. |
| Slot already used that day | You already have an After lunch reading for this date. |
| Day already has 4 readings | You can add only 4 readings per day. |
| Date is after today | Date cannot be in the future. |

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
- The JWT and its cookie both last 7 days.
- Return 401 when the logged-in user no longer exists.
- Take the user from `req.userId` only, never from the request body or URL.
- Every readings and reports query must filter by `user_id`.
- Use `$1, $2` parameters in all SQL.
- Never commit `.env` or a real secret.

**Dates**

- Handle reading dates as `YYYY-MM-DD` text everywhere.
- Set `types.setTypeParser(1082, v => v)` so `pg` does not turn DATE into a JavaScript Date.
- Work out "today" in `APP_TIMEZONE` (default `Asia/Kolkata`), not in the server's own time zone.
- The server sends today in the `/api/auth/me` response. The client uses that date and never sets the time zone itself.
- The Monthly report is the whole month **before** the selected date.

**Errors.** Every error response has this shape:

```json
{ "error": { "field": "value", "message": "Value must be between 40 and 600 mg/dl." } }
```

## Code style

- Routes stay thin: read the request, call a service, send the response.
- Business rules and SQL go in `server/src/services`.
- Range, slot, date-format and date-range logic are plain functions with no database access, so they are easy to test.
- Use clear names and short functions. Comment only to explain why, not what.
- Leave no unused code or `console.log` lines.

## Git

- Commit each working step with a clear message, such as `feat: add reading validation`.
- The commit author is Lucky Verma, with the GitHub no-reply address. Keep the `Co-Authored-By: Claude` line and leave out the session link.
- Never squash the work into one commit, and never change commit dates.
- Run the tests before every push.
- Ask before the first push and before any force push. After the first push, push at the end of each phase.

## Out of scope

Do not add medical advice, diagnosis, or "high" and "low" health labels. Do not build Redis, BullMQ or the doctor role unless Lucky asks.

## Commands

Create these scripts during Phases 0 and 1, and keep this list correct.

| Where | Command | Purpose |
| --- | --- | --- |
| `server` | `npm run dev` | Start the API on port 4000 |
| `server` | `npm run db:setup` | Create the tables |
| `server` | `npm run db:seed` | Create the demo user and readings |
| `server` | `npm test` | Run the tests on the test database |
| `client` | `npm run dev` | Start React |
| `client` | `npm run build` | Check that the client builds |

## If something is unclear

Choose the simplest reading of the brief, write it under Notes in the README, and continue. Ask Lucky only when the choice changes a required feature.
