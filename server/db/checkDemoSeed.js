import { Client } from 'pg';

const THIS_COMPUTER = ['localhost', '127.0.0.1', '::1'];

export function isOnThisComputer(databaseUrl) {
  // Reads the host from the URL. It does not connect.
  const { host } = new Client({ connectionString: databaseUrl });
  // A path is a socket file, which only programs on this computer can use.
  return THIS_COMPUTER.includes(host) || host.startsWith('/');
}

// The password of the demo user is in the code, which is public, so on a real site anyone could log in.
export function checkDemoSeed({ isProduction, databaseUrl, isDemoSeedAllowed }) {
  if (isDemoSeedAllowed) return;
  if (isProduction || !isOnThisComputer(databaseUrl)) {
    throw new Error(
      'The demo user was not added: NODE_ENV is production, or the database is on another ' +
        'computer. Its password is public. To add it anyway, set ALLOW_DEMO_SEED=true.'
    );
  }
}
