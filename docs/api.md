# API

The main addresses are in the [README](../README.md#api). This page has the others, and the shape of the answers.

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

The owner's addresses are under `/api/admin`, listed in [server/src/routes/admin.js](../server/src/routes/admin.js). Anyone else gets 404 there. One of them, `GET /api/admin/users/:id/journey?from=2026-09-01&to=2026-09-30`, gives the visits of one person: the pages in order, an estimated time on each, and what was opened and finished. It covers at most 92 days, 30 without dates, and gives 20 visits at a time (`before` is the id of the oldest one shown). `source` says whether the server saw something itself (`confirmed`) or a page reported it (`browser`). `null` means not observed.

## Answers

With email codes, `register` answers 202 with `resendInSeconds` in place of the user, and so does `login` for an account that still waits for its code.

A report has `from`, `to`, `highest`, `lowest`, `average`, `count` and `readings`. Without readings, `highest`, `lowest` and `average` are `null`.

Every error has the same shape. `field` is `null` when no field is to blame.

```json
{ "error": { "field": "value", "message": "Value must be between 40 and 600 mg/dl." } }
```

The statuses are 400, 401, 403, 404, 409, 413, 415, 429, 500, 502 and 503.
