import { api } from '../api.js';

export const OWNER_LOCKED = 'owner-locked';

// One request of the Control Center.
export async function ownerApi(path, options) {
  try {
    return await api(`/api/admin${path}`, options);
  } catch (error) {
    if (error.status === 403 && error.field === 'login') {
      window.dispatchEvent(new Event(OWNER_LOCKED));
    }
    // Once the diary login has ended, these addresses look like no address at all.
    if (error.status === 404) {
      api('/api/auth/me').catch((me) => me.status === 401 && window.location.assign('/login'));
    }
    throw error;
  }
}
