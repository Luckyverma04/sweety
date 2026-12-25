import { createServer } from 'node:net';
import { Client } from 'pg';

// The demo empties its database, so it first looks that it can go on afterwards. Each problem is one
// sentence that says what to do.
function isPortFree(port) {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', (error) => (error.code === 'EADDRINUSE' ? resolve(false) : reject(error)));
    server.listen(port, () => server.close(() => resolve(true)));
  });
}

export async function findStartProblem({ port, databaseUrl }) {
  if (!(await isPortFree(port))) {
    return `Port ${port} is in use: stop "npm run dev" in server, then run this again.`;
  }
  const client = new Client({ connectionString: databaseUrl });
  try {
    await client.connect();
  } catch (error) {
    // 3D000: there is no database of this name.
    if (error.code !== '3D000') throw error;
    return `The database "${client.database}" does not exist: create it first, as the README says.`;
  }
  await client.end();
  return null;
}
