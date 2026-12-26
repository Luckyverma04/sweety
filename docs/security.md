# Security: the limits

What Sweety does to protect accounts is in the [README](../README.md#security). This page says what it does not do.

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
- The password of the seeded demo user is in the public code. `db:seed` cannot recognise a real database behind a tunnel on `localhost`.
- Without email codes, registration says when an email is already used, so it shows who has an account. With them, the pages and answers are the same for every address.
- The limits count for each internet address. Someone with many addresses, or with patience, can still use up the emails of a day (Brevo's free plan sends 300), and then nobody gets a code until the next day.
- With email codes, a stranger who knows an address can use up its 5 emails or 5 attempts, so its owner waits up to an hour for a new code. A stranger who registers the address while its owner waits for the code makes that code useless for the owner, who then registers again. The stranger gets nothing either way.
- Helmet's security headers cover the API's answers. [customHttp.yml](../customHttp.yml) sets those of the client's files on classic Amplify Hosting, and another host must set them itself. Amplify Gen 3 cannot: there the Content-Security-Policy is written into the page, when `VITE_API_URL` is set.
