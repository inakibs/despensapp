import { expect } from '@playwright/test'

// Flujo completo contra el Supabase local; los correos se leen de su buzón de pruebas.
const MAILBOX = 'http://127.0.0.1:54324'

export async function linkSentTo(email: string, subject: RegExp): Promise<string> {
  let link = ''
  await expect
    .poll(async () => {
      const list = await (await fetch(`${MAILBOX}/api/v1/messages`)).json()
      const message = list.messages.find(
        (m: { To: { Address: string }[]; Subject: string }) =>
          m.To.some((to) => to.Address === email) && subject.test(m.Subject),
      )
      if (!message) return ''
      const body = await (await fetch(`${MAILBOX}/api/v1/message/${message.ID}`)).json()
      link = /href="([^"]*\/auth\/v1\/verify[^"]*)"/.exec(body.HTML)?.[1] ?? ''
      return link.replaceAll('&amp;', '&')
    })
    .not.toBe('')
  return link.replaceAll('&amp;', '&')
}
