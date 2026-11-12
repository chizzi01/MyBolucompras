const FCM_PROJECT_ID = 'mybolucompras'
const FCM_ENDPOINT = `https://fcm.googleapis.com/v1/projects/${FCM_PROJECT_ID}/messages:send`
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token'

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

// Solo la app nativa llama a esta función (sin navegador), así que no se
// habilita CORS abierto: sin Allow-Origin un sitio web no puede invocarla.
const corsHeaders = {
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const MAX_TITLE = 120
const MAX_BODY = 400

// El llamador debe tener una relación real con el destinatario: ser él mismo,
// compartir una deuda/gasto o participar del mismo viaje. Evita que cualquier
// usuario autenticado empuje texto arbitrario a un tercero.
async function puedeNotificar(admin: any, callerId: string, targetId: string): Promise<boolean> {
  if (callerId === targetId) return true

  const { data: deuda } = await admin
    .from('deudores')
    .select('id')
    .eq('user_id', targetId)
    .eq('compartido_con_user_id', callerId)
    .limit(1)
  if (deuda?.length) return true

  const { data: gasto } = await admin
    .from('gastos')
    .select('id')
    .eq('user_id', targetId)
    .eq('compartido_con_user_id', callerId)
    .limit(1)
  if (gasto?.length) return true

  const { data: mios } = await admin
    .from('viaje_participantes')
    .select('viaje_id')
    .eq('user_id', callerId)
  const viajeIds = (mios ?? []).map((r: any) => r.viaje_id)
  if (viajeIds.length) {
    const { data: comun } = await admin
      .from('viaje_participantes')
      .select('viaje_id')
      .eq('user_id', targetId)
      .in('viaje_id', viajeIds)
      .limit(1)
    if (comun?.length) return true
  }
  return false
}

function base64url(input: Uint8Array | string): string {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : input
  let binary = ''
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i])
  }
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

  const signatureBuffer = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    key,
    new TextEncoder().encode(signingInput),
  )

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

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  if (req.method !== 'POST') {
    return new Response('Method not allowed', { status: 405, headers: corsHeaders })
  }

  const authHeader = req.headers.get('Authorization')
  if (!authHeader?.startsWith('Bearer ')) {
    return new Response('Unauthorized', { status: 401, headers: corsHeaders })
  }
  const jwt = authHeader.slice(7)

  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  )

  // Valida el JWT contra Auth: antes solo se miraba el prefijo "Bearer ", así
  // que la anon key pública alcanzaba para llamar a la función.
  const { data: userData, error: authError } = await admin.auth.getUser(jwt)
  const caller = userData?.user
  if (authError || !caller) {
    return new Response('Unauthorized', { status: 401, headers: corsHeaders })
  }

  try {
    // El body trae `token` por compatibilidad con clientes viejos; se ignora:
    // el token FCM se resuelve en el servidor a partir de `userId`.
    const { userId, title, body, data } = await req.json()

    if (!userId || typeof userId !== 'string') {
      return new Response(
        JSON.stringify({ error: 'userId is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      )
    }

    if (!(await puedeNotificar(admin, caller.id, userId))) {
      return new Response(
        JSON.stringify({ error: 'forbidden' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      )
    }

    const { data: perfil } = await admin
      .from('profiles')
      .select('fcm_token')
      .eq('id', userId)
      .maybeSingle()
    const token = perfil?.fcm_token
    if (!token) {
      return new Response(
        JSON.stringify({ error: 'no token for user', tokenInvalid: false }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      )
    }

    const raw = Deno.env.get('GOOGLE_SERVICE_ACCOUNT')
    if (!raw) throw new Error('GOOGLE_SERVICE_ACCOUNT secret not configured')

    const sa = JSON.parse(raw)
    const accessToken = await getAccessToken(sa.client_email, sa.private_key)

    const fcmPayload = {
      message: {
        token,
        notification: {
          title: String(title ?? '').slice(0, MAX_TITLE),
          body: String(body ?? '').slice(0, MAX_BODY),
        },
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
        data: data
          ? Object.fromEntries(Object.entries(data).map(([k, v]) => [k, String(v)]))
          : {},
      },
    }

    const fcmRes = await fetch(FCM_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(fcmPayload),
    })

    const result = await fcmRes.json()

    if (!fcmRes.ok) {
      console.error('[FCM] Error:', JSON.stringify(result))
      const fcmStatus = result.error?.status
      const tokenInvalid = fcmStatus === 'NOT_FOUND' || fcmStatus === 'UNREGISTERED'
      if (tokenInvalid) await admin.from('profiles').update({ fcm_token: null }).eq('id', userId)
      return new Response(
        JSON.stringify({ error: result.error?.message ?? 'FCM error', tokenInvalid }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      )
    }

    return new Response(
      JSON.stringify({ success: true, messageId: result.name }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    )
  } catch (err) {
    console.error('[FCM] Exception:', err)
    return new Response(
      JSON.stringify({ error: String(err.message) }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    )
  }
})
