import { pool } from '../db.js';

// When each login was last used. Noted in memory and written together now and then, so that no
// request waits for it. A server that is killed loses a few seconds of notes, which is all.
const MOST = 1000;
const seen = new Set();

export function noteSeen(loginId) {
  if (loginId && seen.size < MOST) seen.add(loginId);
}

export async function writeSeen() {
  if (seen.size === 0) return;
  const loginIds = [...seen];
  seen.clear();
  try {
    await pool.query(
      `UPDATE logins SET seen_at = now()
       WHERE login_id = ANY ($1::uuid[]) AND seen_at < now() - interval '5 minutes'`,
      [loginIds]
    );
  } catch (error) {
    // Not tried again: an old note is not worth the memory.
    console.error('Cannot write when logins were last used:', error.message);
  }
}
