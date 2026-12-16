// Envía los avisos push pendientes. Lo llama el programador (pg_cron) cada minuto.
// Usa la credencial de servicio solo para las funciones push_claim/push_report.
// El texto es el genérico del aviso; nunca se registra el contenido ni los endpoints.
import { createClient } from 'npm:@supabase/supabase-js@2.45.4'
import webpush from 'npm:web-push@3.6.7'
import { groupJobs, summarize, type Job } from './dispatch.ts'

const env = (k: string) => Deno.env.get(k) ?? ''

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('method not allowed', { status: 405 })
  const secret = env('DISPATCH_SECRET')
  if (secret && req.headers.get('x-dispatch-secret') !== secret) {
    return new Response('forbidden', { status: 403 })
  }
  const pub = env('VAPID_PUBLIC_KEY')
  const priv = env('VAPID_PRIVATE_KEY')
  const subject = env('VAPID_SUBJECT')
  if (!pub || !priv || !subject)
    return Response.json({ error: 'vapid_not_configured' }, { status: 503 })
  webpush.setVapidDetails(subject, pub, priv)

  const db = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), {
    auth: { persistSession: false },
  })
  const { data, error } = await db.rpc('push_claim', { p_limit: 25 })
  if (error) return Response.json({ error: 'claim_failed' }, { status: 500 })

  let sent = 0
  let failed = 0
  for (const g of groupJobs((data ?? []) as Job[])) {
    const payload = JSON.stringify({ title: g.title, body: g.body })
    const results = await Promise.all(
      g.jobs.map(async (j) => {
        try {
          const r = await webpush.sendNotification(
            { endpoint: j.endpoint, keys: { p256dh: j.p256dh, auth: j.auth } },
            payload,
            { TTL: 3600, urgency: 'normal' },
          )
          return { endpoint: j.endpoint, status: r.statusCode as number | null }
        } catch (e) {
          return { endpoint: j.endpoint, status: (e as { statusCode?: number }).statusCode ?? null }
        }
      }),
    )
    const outcome = summarize(results)
    await db.rpc('push_report', { p_notification: g.id, p_ok: outcome.ok, p_gone: outcome.gone })
    if (outcome.ok) sent++
    else failed++
  }
  return Response.json({ sent, failed })
})
