import { getStore } from '@netlify/blobs';

interface StoredDb {
  events: unknown[];
  auditLog: unknown[];
}

const STORE_NAME = 'chronology-db';
const DB_KEY = 'state.json';

export default async (req: Request) => {
  const store = getStore(STORE_NAME);

  if (req.method === 'GET') {
    const data = (await store.get(DB_KEY, { type: 'json' })) as StoredDb | null;
    return Response.json(data ?? { events: [], auditLog: [] });
  }

  if (req.method === 'PUT' || req.method === 'POST') {
    const body = (await req.json()) as Partial<StoredDb>;
    const payload: StoredDb = {
      events: Array.isArray(body.events) ? body.events : [],
      auditLog: Array.isArray(body.auditLog) ? body.auditLog : []
    };

    await store.setJSON(DB_KEY, payload);
    return Response.json({ ok: true, ...payload });
  }

  return new Response('Method Not Allowed', { status: 405 });
};
