import { Client } from 'pg';
import { isOnThisComputer } from './checkDemoSeed.js';

// The demo empties its database and fills it with invented people, so it takes only one whose name
// ends in "_demo", on this computer. Without DEMO_DATABASE_URL it is that of DATABASE_URL with
// "_demo" added to the name.
export function chooseDemoDatabase({ NODE_ENV, DATABASE_URL, DEMO_DATABASE_URL }) {
  let url = DEMO_DATABASE_URL;
  if (!url && DATABASE_URL) {
    const address = new URL(DATABASE_URL);
    address.pathname += '_demo';
    url = address.href;
  }
  const isFine =
    url &&
    NODE_ENV !== 'production' &&
    new Client({ connectionString: url }).database?.endsWith('_demo') &&
    isOnThisComputer(url);
  if (!isFine) {
    throw new Error(
      'The demo needs a database of its own on this computer, with a name that ends in "_demo".'
    );
  }
  return url;
}
