// Starts the server for the browser tests of the Control Center: an emptied test database with one
// owner whose password and key the tests know.
import { emptyWithOwner } from './emptyWithOwner.js';

if (process.env.NODE_ENV !== 'test') throw new Error('Only for the test database.');

await emptyWithOwner();

// Last, so that the server starts only once the owner is there.
await import('../src/server.js');
