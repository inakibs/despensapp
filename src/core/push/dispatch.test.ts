import { describe, expect, it } from 'vitest'
import { groupJobs, isGone, summarize } from '../../../supabase/functions/send-push/dispatch'

const job = (id: string, endpoint: string) => ({
  notification_id: id,
  title: 'T',
  body: null,
  endpoint,
  p256dh: 'k',
  auth: 'a',
})

describe('envío push', () => {
  it('agrupa por aviso y deja el cuerpo vacío si no hay', () => {
    const g = groupJobs([job('1', 'https://a'), job('1', 'https://b'), job('2', 'https://c')])
    expect(g.map((x) => [x.id, x.jobs.length, x.body])).toEqual([
      ['1', 2, ''],
      ['2', 1, ''],
    ])
  })
  it('detecta dispositivos desaparecidos', () => {
    expect(isGone(410)).toBe(true)
    expect(isGone(404)).toBe(true)
    expect(isGone(500)).toBe(false)
  })
  it('basta que un dispositivo lo reciba y limpia los caducados', () => {
    expect(
      summarize([
        { endpoint: 'a', status: 201 },
        { endpoint: 'b', status: 410 },
      ]),
    ).toEqual({ ok: true, gone: ['b'] })
    expect(
      summarize([
        { endpoint: 'a', status: 500 },
        { endpoint: 'b', status: null },
      ]),
    ).toEqual({ ok: false, gone: [] })
  })
})
