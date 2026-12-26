import { firestoreRooms } from '../server/firestore.js';
import { liveHandler } from '../server/live.js';

const { FIREBASE_API_KEY, FIREBASE_PROJECT_ID, FIREBASE_USER, FIREBASE_PASSWORD } = process.env;

const handler =
  FIREBASE_API_KEY && FIREBASE_PROJECT_ID && FIREBASE_USER && FIREBASE_PASSWORD
    ? liveHandler(firestoreRooms({ FIREBASE_API_KEY, FIREBASE_PROJECT_ID, FIREBASE_USER, FIREBASE_PASSWORD }))
    : async () => new Response('{"error":"setup"}', { status: 503, headers: { 'content-type': 'application/json' } });

export const POST = (request: Request) => handler(request);
