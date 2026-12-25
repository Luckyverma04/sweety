import { app } from './app.js';
import { config } from './config.js';
import { pool } from './db.js';
import { cleanUp } from './services/cleanUp.js';
import { flush } from './services/record.js';

const server = app.listen(config.port);
// unref, so that a timer alone never keeps the process running.
setInterval(flush, 10_000).unref();
setInterval(cleanUp, 12 * 60 * 60 * 1000).unref();
cleanUp();

// A host stops the server with SIGTERM, for example to start a new release: finish the requests,
// write what is still in memory, and go.
process.once('SIGTERM', () => {
  // A request that never ends must not keep the old server alive.
  setTimeout(() => process.exit(1), 8_000).unref();
  server.close(async () => {
    await flush();
    await pool.end();
  });
  server.closeIdleConnections();
});
