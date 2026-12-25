import { config } from '../../config.js';
import { pool } from '../../db.js';
import { check } from '../../utils/httpError.js';
import { SETTINGS } from '../../utils/settingList.js';
import { readSettings } from '../settings.js';

export async function readAllSettings() {
  const { isEmailOn, loginLimit, registerLimit, codeMinutes, timeZone } = config;
  return {
    settings: await readSettings(),
    // Shown, and set only on the server.
    fixed: { isEmailOn, loginLimit, registerLimit, codeMinutes, timeZone },
  };
}

// One statement for the change and its line in the audit log.
export async function changeSetting(name, value) {
  const isKnown = Object.hasOwn(SETTINGS, name) && SETTINGS[name].isValid(value);
  check(isKnown, null, 'This setting cannot have that value.');
  await pool.query(
    `WITH done AS (
       INSERT INTO app_settings (name, value) VALUES ($1, $2)
       ON CONFLICT (name) DO UPDATE SET value = excluded.value, changed_at = now()
       RETURNING name
     )
     INSERT INTO audit_log (action, detail) SELECT 'setting_changed', name FROM done`,
    [name, JSON.stringify(value)]
  );
}
