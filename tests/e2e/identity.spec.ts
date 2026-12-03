import { expect, test } from '@playwright/test'

// Flujo completo contra el Supabase local; los correos se leen de su buzón de pruebas.
const MAILBOX = 'http://127.0.0.1:54324'

async function linkSentTo(email: string, subject: RegExp): Promise<string> {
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

test('registro, confirmación, perfil, salida y recuperación sin hogar', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  const email = `e2e-${Date.now()}@example.com`
  // Diagnóstico en CI: solo datos sintéticos del entorno local.
  page.on('response', async (response) => {
    if (response.status() >= 400)
      console.log(response.status(), new URL(response.url()).pathname, await response.text())
  })

  await page.goto('/perfil')
  await expect(page.getByRole('heading', { name: 'Inicia sesión' })).toBeVisible()

  await page.getByRole('link', { name: 'Créala' }).click()
  await page.getByLabel('Nombre visible').fill('Ane Prueba')
  await page.getByLabel('Correo').fill(email)
  await page.getByLabel('Contraseña').fill('ejemplo123')
  await page.getByRole('button', { name: 'Crear cuenta' }).click()
  await expect(page.getByRole('heading', { name: 'Revisa tu correo' })).toBeVisible()

  await page.goto(await linkSentTo(email, /confirm/i))
  await page.getByRole('link', { name: 'Continuar en mi espacio personal' }).click()
  await expect(page.getByText('Personal · solo tú')).toBeVisible()

  await page.getByRole('link', { name: 'Perfil', exact: true }).click()
  await expect(page.getByLabel('Nombre visible')).toHaveValue('Ane Prueba')
  await page.getByLabel('Nombre visible').fill('Ane Cambiada')
  await page.getByRole('button', { name: 'Guardar cambios' }).click()
  await expect(page.getByText('Cambios guardados.')).toBeVisible()
  await page.reload()
  await expect(page.getByLabel('Nombre visible')).toHaveValue('Ane Cambiada')

  await page.getByRole('link', { name: 'Cerrar sesión' }).click()
  await page.getByRole('button', { name: 'Cerrar sesión' }).click()
  await expect(page.getByRole('heading', { name: 'Inicia sesión' })).toBeVisible()

  await page.getByRole('link', { name: 'He olvidado mi contraseña' }).click()
  // Esperar a la vista nueva: la de entrada también tiene un campo «Correo».
  await expect(page.getByRole('heading', { name: 'Recupera tu contraseña' })).toBeVisible()
  await page.getByLabel('Correo').fill(email)
  await page.getByRole('button', { name: 'Enviar enlace' }).click()
  await expect(page.getByRole('heading', { name: 'Revisa tu correo' })).toBeVisible()
  await page.goto(await linkSentTo(email, /reset/i))
  await page.getByLabel('Contraseña nueva').fill('ejemplo456')
  await page.getByLabel('Repítela').fill('ejemplo456')
  await page.getByRole('button', { name: 'Guardar contraseña' }).click()
  await expect(page.getByRole('heading', { name: 'Inicio' })).toBeVisible()

  await page.goto('/salir')
  await page.getByRole('button', { name: 'Cerrar sesión' }).click()
  await page.getByLabel('Correo').fill(email)
  await page.getByLabel('Contraseña').fill('ejemplo456')
  await page.getByRole('button', { name: 'Iniciar sesión' }).click()
  await expect(page.getByText('Personal · solo tú')).toBeVisible()

  expect(errors).toEqual([])
})
