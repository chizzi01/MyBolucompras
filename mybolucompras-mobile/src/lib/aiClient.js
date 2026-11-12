import { FEATURES } from '../config/features';

const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';

// A1: con FEATURES.iaEdge la key vive como secret en la edge function `ai-proxy`
// y el cliente solo manda su JWT. Sin flag: llamada directa con la key del bundle.
export const iaDisponible = (apiKey) => FEATURES.iaEdge || !!apiKey;

// 2.9: sin timeout un fetch colgado bloqueaba la cola de notificaciones.
const TIMEOUT_MS = 30000;
function fetchT(url, opts) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  return fetch(url, { ...opts, signal: ctl.signal }).finally(() => clearTimeout(t));
}

export async function aiFetch(body, apiKey) {
  if (!FEATURES.iaEdge) {
    return fetchT(OPENROUTER_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
        'HTTP-Referer': 'https://mybolucompras.app',
        'X-Title': 'Budget Buddy',
      },
      body: JSON.stringify(body),
    });
  }
  const { supabase, SUPABASE_URL } = require('./supabase'); // lazy: evita cargar supabase en tests/ruta directa
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) throw new Error('No autenticado');
  return fetchT(`${SUPABASE_URL}/functions/v1/ai-proxy`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
    body: JSON.stringify(body),
  });
}
