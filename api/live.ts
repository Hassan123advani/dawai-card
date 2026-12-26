import { roomsFromSettings } from '../server/firestore.js';
import { liveHandler } from '../server/live.js';

const rooms = roomsFromSettings();
const handler = rooms
  ? liveHandler(rooms)
  : async () => new Response('{"error":"setup"}', { status: 503, headers: { 'content-type': 'application/json' } });

export const POST = (request: Request) => handler(request);
