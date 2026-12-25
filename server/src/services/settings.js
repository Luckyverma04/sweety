import { pool } from '../db.js';
import { withStandards } from '../utils/settingList.js';

// All rows as one object, or null. Also read along with the login check, to save a round trip.
export const STORED_SETTINGS = '(SELECT jsonb_object_agg(name, value) FROM app_settings)';

export async function readSettings() {
  const { rows } = await pool.query(`SELECT ${STORED_SETTINGS} AS settings`);
  return withStandards(rows[0].settings);
}

// What /api/auth/me adds for a page: only what differs from a server without settings.
export function toPageSettings(settings) {
  const { message, csvExport } = withStandards(settings);
  return { ...(message && { message }), ...(!csvExport && { isCsvOff: true }) };
}
