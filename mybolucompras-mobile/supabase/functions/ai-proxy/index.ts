// NO DESPLEGADA. Proxy a OpenRouter: la key vive como secret (OPENROUTER_API_KEY), no en el bundle.
// Deploy: supabase functions deploy ai-proxy && supabase secrets set OPENROUTER_API_KEY=...
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const MODELOS = new Set(['openai/gpt-4o-mini']);
const MAX_BYTES = 6_000_000; // foto base64
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer /, '');
  if (!jwt) return json({ error: 'unauthorized' }, 401);
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: { user }, error } = await admin.auth.getUser(jwt);
  if (error || !user) return json({ error: 'unauthorized' }, 401);

  const raw = await req.text();
  if (raw.length > MAX_BYTES) return json({ error: 'too large' }, 413);
  let body: any;
  try { body = JSON.parse(raw); } catch { return json({ error: 'bad json' }, 400); }
  if (!MODELOS.has(body.model) || !Array.isArray(body.messages)) return json({ error: 'bad request' }, 400);

  const r = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${Deno.env.get('OPENROUTER_API_KEY')}`,
      'X-Title': 'Budget Buddy',
    },
    body: JSON.stringify({ model: body.model, messages: body.messages, temperature: body.temperature ?? 0.1 }),
  });
  return new Response(await r.text(), { status: r.status, headers: { 'Content-Type': 'application/json' } });
});
