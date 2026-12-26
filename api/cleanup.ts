import { handleSchedule } from '@vercel/schedules';
import { roomsFromSettings } from '../server/firestore.js';
import { clearOld } from '../server/live.js';

/**
 * Runs once a night (see vercel.json) and deletes shared practices nobody used for two weeks,
 * so the names and numbers in them are gone even when nobody opens the site.
 * It has no address on the internet. Only Vercel's own timer can start it.
 */
export const POST = handleSchedule(async () => {
  const rooms = roomsFromSettings();
  if (!rooms) throw new Error('The database settings are missing');
  console.log('cleanup: deleted', await clearOld(rooms, Date.now()));
});
