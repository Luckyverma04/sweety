import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import { config } from './config.js';
import { allowFrontend } from './middleware/allowFrontend.js';
import { errorHandler } from './middleware/errorHandler.js';
import { measureRequests } from './middleware/measureRequests.js';
import { refuseOtherSites } from './middleware/refuseOtherSites.js';
import { adminRouter } from './routes/admin.js';
import { authRouter } from './routes/auth.js';
import { eventsRouter } from './routes/events.js';
import { feedbackRouter } from './routes/feedback.js';
import { jobsRouter } from './routes/jobs.js';
import { privacyRouter } from './routes/privacy.js';
import { readingsRouter } from './routes/readings.js';
import { remindersRouter } from './routes/reminders.js';
import { reportsRouter } from './routes/reports.js';
import { unsubscribeRouter } from './routes/unsubscribe.js';
import { addressNotFound } from './utils/httpError.js';

export const app = express();

// Behind a proxy, the address of the visitor is in a header. The limits in rateLimit.js count by it.
app.set('trust proxy', config.proxyCount);

// Safe default headers, and no header that names Express.
app.use(helmet());
// The browser must not keep health data on the disk, where it would still be after a log out.
app.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
app.use(allowFrontend);
app.use(measureRequests);
// Before the check of the origin: these two are not called by a page of ours, and they use no
// cookie. A secret or a signed token in the request itself proves who may call them.
app.use('/api/jobs', jobsRouter);
app.use('/api/reminders', unsubscribeRouter);
app.use(refuseOtherSites);
app.use(express.json());
app.use(cookieParser());

app.get('/api/health', (req, res) => {
  res.json({ ok: true });
});
app.use('/api/auth', authRouter);
app.use('/api/privacy', privacyRouter);
app.use('/api/events', eventsRouter);
app.use('/api/feedback', feedbackRouter);
app.use('/api/readings', readingsRouter);
app.use('/api/reports', reportsRouter);
app.use('/api/reminders', remindersRouter);
app.use('/api/admin', adminRouter);

app.use(() => {
  throw addressNotFound();
});
app.use(errorHandler);
