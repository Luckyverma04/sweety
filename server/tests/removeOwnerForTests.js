// Run before the browser tests without an owner: the tests of the Control Center leave one in the
// test database, and then every page would ask whether use may be counted.
import { pool } from '../src/db.js';
import { findOwner, removeOwner } from '../src/services/ownerAccount.js';

if (process.env.NODE_ENV !== 'test') throw new Error('Only for the test database.');
const owner = await findOwner();
if (owner) await removeOwner(owner.id);
await pool.end();
