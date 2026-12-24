import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import { errorHandler } from './middleware/errorHandler.js';
import { refuseOtherSites } from './middleware/refuseOtherSites.js';
import { authRouter } from './routes/auth.js';
import { readingsRouter } from './routes/readings.js';
import { reportsRouter } from './routes/reports.js';
import { HttpError } from './utils/httpError.js';

export const app = express();

// Safe default headers, and no header that names Express.
app.use(helmet());
// The browser must not keep health data on the disk, where it would still be after a log out.
app.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
app.use(refuseOtherSites);
app.use(express.json());
app.use(cookieParser());

app.get('/api/health', (req, res) => {
  res.json({ ok: true });
});
app.use('/api/auth', authRouter);
app.use('/api/readings', readingsRouter);
app.use('/api/reports', reportsRouter);

app.use(() => {
  throw new HttpError(404, 'This address does not exist.');
});
app.use(errorHandler);
