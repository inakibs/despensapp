import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

// Auditoría automática (WCAG 2.1 A/AA) de las pantallas públicas, en claro y oscuro.
const routes = ['/entrar', '/registro']

for (const scheme of ['light', 'dark'] as const) {
  for (const route of routes) {
    test(`sin violaciones de accesibilidad: ${route} (${scheme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme })
      await page.goto(route)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await page.waitForLoadState('networkidle')
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
      expect(
        results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`),
      ).toEqual([])
    })
  }
}
