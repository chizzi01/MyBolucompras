// Edge Function: push del día de vencimiento del resumen de cada tarjeta.
// La llama pg_cron una vez por día a las 9:00 de Argentina (migrations/20261209_vencimiento_tarjetas_cron.sql).
// Respeta lo elegido en el recordatorio de la app: si para el vencimiento de hoy la tarjeta tiene
// venc_aviso_estado ('pagado' = "Ya pagué", 'omitido' = "No volver a recordar"), no manda nada.
// Misma regla que la app (utils/cicloTarjeta.js): cierre el día `cierreDia` de cada mes (29-31 se
// clampa al último día del mes) y vencimiento `vencDias` días después, sacados del cierre/vencimiento guardados.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const FCM_PROJECT_ID = 'mybolucompras'
const FCM_ENDPOINT = `https://fcm.googleapis.com/v1/projects/${FCM_PROJECT_ID}/messages:send`
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token'
const TIMEZONE = 'America/Argentina/Buenos_Aires'
const DAY_MS = 864e5

function base64url(input: Uint8Array | string): string {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : input
  let binary = ''
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i])
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '')
}

function pemToArrayBuffer(pem: string): ArrayBuffer {
  const b64 = pem
    .replace(/-----BEGIN PRIVATE KEY-----/, '')
    .replace(/-----END PRIVATE KEY-----/, '')
    .replace(/\s+/g, '')
  const binary = atob(b64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes.buffer
}

async function getAccessToken(clientEmail: string, privateKeyPem: string): Promise<string> {
  const now = Math.floor(Date.now() / 1000)
  const header = base64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))
  const claims = base64url(JSON.stringify({
    iss: clientEmail,
    scope: 'https://www.googleapis.com/auth/firebase.messaging',
    aud: GOOGLE_TOKEN_URL,
    iat: now,
    exp: now + 3600,
  }))
  const signingInput = `${header}.${claims}`
  const key = await crypto.subtle.importKey(
    'pkcs8',
    pemToArrayBuffer(privateKeyPem.replace(/\\n/g, '\n')),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const signatureBuffer = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(signingInput))
  const jwt = `${signingInput}.${base64url(new Uint8Array(signatureBuffer))}`
  const res = await fetch(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwt,
    }),
  })
  const json = await res.json()
  if (!json.access_token) throw new Error(`Token exchange failed: ${JSON.stringify(json)}`)
  return json.access_token
}

async function sendFcm(accessToken: string, token: string, title: string, body: string, data: Record<string, string>) {
  const fcmPayload = {
    message: {
      token,
      notification: { title, body },
      android: {
        priority: 'HIGH',
        notification: {
          channel_id: 'default',
          color: '#6366F1',
          sound: 'default',
          notification_priority: 'PRIORITY_HIGH',
          default_vibrate_timings: true,
        },
      },
      data,
    },
  }
  const res = await fetch(FCM_ENDPOINT, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(fcmPayload),
  })
  const result = await res.json()
  if (!res.ok) console.error('[FCM] Error sending to token:', JSON.stringify(result))
  return res.ok
}

// Fechas como días UTC (sin horas) para no depender de la zona del servidor.
const utc = (y: number, m: number, d: number) => Date.UTC(y, m, d)
const parseISO = (s: string) => utc(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10))
const isoDe = (t: number) => new Date(t).toISOString().slice(0, 10)
// Día `d` del mes `m` (m puede desbordar); 29-31 en meses cortos se clampa al último día.
const mk = (y: number, m: number, d: number) => utc(y, m, Math.min(d, new Date(Date.UTC(y, m + 1, 0)).getUTCDate()))

function hoyArgentina(): number {
  return parseISO(new Intl.DateTimeFormat('en-CA', { timeZone: TIMEZONE }).format(new Date()))
}

// ¿Vence hoy algún resumen de la tarjeta? vencDias va de 1 a 25, así que alcanza con mirar los
// cierres de este mes y de los dos anteriores.
function venceHoy(cierre: string, vencimiento: string | null, hoy: number): boolean {
  const cierreDia = +cierre.slice(8, 10)
  const vencDias = vencimiento ? Math.round((parseISO(vencimiento) - parseISO(cierre)) / DAY_MS) : 10
  if (!(vencDias >= 1 && vencDias <= 25)) return false
  const h = new Date(hoy)
  for (let k = 0; k >= -2; k--) {
    if (mk(h.getUTCFullYear(), h.getUTCMonth() + k, cierreDia) + vencDias * DAY_MS === hoy) return true
  }
  return false
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 })
  }

  const authHeader = req.headers.get('Authorization')
  const cronSecret = Deno.env.get('CRON_SECRET')
  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return new Response('Unauthorized', { status: 401 })
  }

  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)

  const hoy = hoyArgentina()
  const hoyIso = isoDe(hoy)

  const { data: tarjetas, error } = await supabase
    .from('tarjetas')
    .select('id, user_id, banco, ultimos4, alias, cierre, vencimiento, venc_aviso_estado, venc_aviso_fecha')
    .not('cierre', 'is', null)

  if (error) {
    console.error('[Vencimientos] Error leyendo tarjetas:', error.message)
    return new Response(JSON.stringify({ error: error.message }), { status: 500 })
  }

  const vencen = (tarjetas ?? []).filter(t =>
    venceHoy(t.cierre, t.vencimiento, hoy)
    && !(t.venc_aviso_estado && t.venc_aviso_fecha === hoyIso))

  let enviadas = 0
  if (vencen.length > 0) {
    const userIds = [...new Set(vencen.map(t => t.user_id))]
    const { data: perfiles, error: perfilesError } = await supabase
      .from('profiles')
      .select('id, fcm_token')
      .in('id', userIds)
      .not('fcm_token', 'is', null)
    if (perfilesError) {
      console.error('[Vencimientos] Error leyendo perfiles:', perfilesError.message)
      return new Response(JSON.stringify({ error: perfilesError.message }), { status: 500 })
    }
    const tokenDe = new Map((perfiles ?? []).map(p => [p.id, p.fcm_token as string]))

    const raw = Deno.env.get('GOOGLE_SERVICE_ACCOUNT')
    if (!raw) throw new Error('GOOGLE_SERVICE_ACCOUNT secret not configured')
    const sa = JSON.parse(raw)
    const accessToken = await getAccessToken(sa.client_email, sa.private_key)

    for (const t of vencen) {
      const token = tokenDe.get(t.user_id)
      if (!token) continue
      const nombre = t.ultimos4 ? `${t.banco} terminada en ${t.ultimos4}` : (t.alias || t.banco)
      try {
        const ok = await sendFcm(accessToken, token, '💳 Hoy vence tu tarjeta',
          `Vence el resumen de ${nombre}. No te olvides de pagarlo.`,
          { type: 'vencimiento_tarjeta', screen: 'Dashboard', tarjetaId: t.id })
        if (ok) enviadas++
      } catch (err) {
        console.error(`[Vencimientos] Error enviando tarjeta ${t.id}:`, err?.message ?? err)
      }
    }
  }

  return new Response(JSON.stringify({ success: true, fecha: hoyIso, vencenHoy: vencen.length, notificacionesEnviadas: enviadas }), {
    headers: { 'Content-Type': 'application/json' },
  })
})
