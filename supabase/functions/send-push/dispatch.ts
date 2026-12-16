// Lógica pura del envío: agrupa trabajos por aviso y decide el resultado. Sin dependencias.
export interface Job {
  notification_id: string
  title: string
  body: string | null
  endpoint: string
  p256dh: string
  auth: string
}

export interface Group {
  id: string
  title: string
  body: string
  jobs: Job[]
}

export function groupJobs(jobs: Job[]): Group[] {
  const map = new Map<string, Group>()
  for (const j of jobs) {
    const g = map.get(j.notification_id) ?? {
      id: j.notification_id,
      title: j.title,
      body: j.body ?? '',
      jobs: [],
    }
    g.jobs.push(j)
    map.set(j.notification_id, g)
  }
  return [...map.values()]
}

/** 404/410: el dispositivo ya no existe y su suscripción debe borrarse. */
export const isGone = (status: number | undefined) => status === 404 || status === 410

export interface Outcome {
  ok: boolean
  gone: string[]
}

export function summarize(results: { endpoint: string; status: number | null }[]): Outcome {
  return {
    ok: results.some((r) => r.status !== null && r.status >= 200 && r.status < 300),
    gone: results.filter((r) => isGone(r.status ?? undefined)).map((r) => r.endpoint),
  }
}
