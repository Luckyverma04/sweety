# Performance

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
