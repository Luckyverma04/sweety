import { app } from './app.js';
import { config } from './config.js';
import { writeSeen } from './services/seenLogins.js';

app.listen(config.port);
// unref, so that this timer alone never keeps the process running.
setInterval(writeSeen, 10_000).unref();
