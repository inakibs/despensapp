import { expect, test } from '@playwright/test'

test('la aplicación carga sin errores de consola', async ({ page }) => {
  const errors: string[] = []
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()))
  page.on('pageerror', (error) => errors.push(error.message))

  await page.goto('/ruta-inexistente')

  await expect(page.getByRole('heading', { name: 'Despensapp' })).toBeVisible()
  expect(errors).toEqual([])
})
