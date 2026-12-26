# Demonstration script

A recording of about 2 and a half minutes.

**Before you record:** run `npm run db:seed` in `server`, so today has 2 empty slots, and keep the email and password that it prints. Start the server and the client, open http://localhost:5173 in a window about 1280 pixels wide, and set the theme to Light.

| Time | What to show | What to say |
| --- | --- | --- |
| 0:00 | The Login page | "This is Sweety, a blood glucose diary. A patient records up to four readings a day. It is built with React, Express and PostgreSQL." |
| 0:10 | Press the eye button, then log in with the login that `db:seed` printed | "Passwords are stored as bcrypt hashes. The login is a cookie that scripts on the page cannot read." |
| 0:20 | The Dashboard: the sun over the hills, the week, the 4 cards, the chart | "The Dashboard shows today. Two of four moments are recorded, and the week is beside them. Below are the last 14 days." |
| 0:35 | Press "Add After lunch", type `95.5`, save | "The server checks every value. A decimal is refused, with a message beside the field, and my text stays." |
| 0:50 | Change it to `130` and save | "Now it is saved, and its moment on the arc fills." |
| 1:00 | Press "Add After dinner", choose the slot "After lunch", type `120`, save, then close | "Each slot can be filled only once a day. The database checks this too." |
| 1:15 | Edit the After lunch reading to `135`, then delete it and confirm | "Readings can be edited, and deleting asks first." |
| 1:30 | Open Readings, pick an earlier day in the calendar | "The dots show how full each day is. Dates in the future cannot be chosen." |
| 1:40 | Open Reports: Daily, Month-to-date, Monthly | "Each report has the highest, lowest, average to one decimal and the count. Monthly is the whole month before the selected date." |
| 1:55 | Scroll the Monthly charts and table, press "Save as CSV" | "One chart for each slot, all on the same scale. A missing reading is a gap, never zero. The report can be saved or printed." |
| 2:10 | Choose the Dark theme, then make the window narrow | "There is a dark theme, and on a phone the menu moves to the bottom." |
| 2:20 | Account menu, "Log out" | "Log out cancels the login on the server too. The project has server, client and browser tests. Thank you." |
