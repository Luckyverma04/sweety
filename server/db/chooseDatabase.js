// Lets the command work on a hosted database from this computer, with nothing in a file or in the
// shell's history. It must run before config.js is loaded, so it imports nothing of the app.
export async function chooseDatabase({ askHidden }, env) {
  const url = (await askHidden('Address of the database (Enter for the one in server/.env): ')).trim();
  if (!url) return;
  if (!['postgres:', 'postgresql:'].includes(URL.parse(url)?.protocol)) {
    throw new Error('That is not the address of a PostgreSQL database.');
  }
  // The key of the phone app is encrypted with it, so it must be the one of that server.
  const secret = await askHidden('JWT_SECRET of that server: ');
  if (!secret) throw new Error('That server\'s JWT_SECRET is needed too.');
  env.DATABASE_URL = url;
  env.JWT_SECRET = secret;
}
