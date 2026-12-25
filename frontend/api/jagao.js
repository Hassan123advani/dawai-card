// Har 15 minute: agar yaad dehani qareeb ho to Render ke soye hue backend ko jaga do. Koi raaz ya data yahan nahi.
const NEXT = 'https://firestore.googleapis.com/v1/projects/dawai-card-pk/databases/(default)/documents/public/jagao';
const BACKEND = 'https://dawai-card-api.onrender.com/healthz';

export async function GET() {
  try {
    const r = await fetch(NEXT, { signal: AbortSignal.timeout(10_000), cache: 'no-store' });
    const at = r.ok ? Number((await r.json()).fields?.at?.integerValue ?? 0) : 0;
    const soon = at > 0 && at - Date.now() < 36 * 60_000;
    const woke = soon ? (await fetch(BACKEND, { signal: AbortSignal.timeout(100_000) })).ok : false;
    return Response.json({ soon, woke });
  } catch {
    return Response.json({ error: 'backend did not answer' }, { status: 502 });
  }
}
