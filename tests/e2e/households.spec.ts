import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { linkSentTo } from './mailbox'

async function signUp(page: Page, name: string, email: string) {
  await page.goto('/registro')
  await page.getByLabel('Nombre visible').fill(name)
  await page.getByLabel('Correo').fill(email)
  await page.getByLabel('Contraseña').fill('ejemplo123')
  await page.getByRole('button', { name: 'Crear cuenta' }).click()
  await expect(page.getByRole('heading', { name: 'Revisa tu correo' })).toBeVisible()
  await page.goto(await linkSentTo(email, /confirm/i))
  await expect(page.getByRole('heading', { name: 'Te damos la bienvenida' })).toBeVisible()
}

// Auditoría automática WCAG 2.1 A/AA de la pantalla actual.
async function audit(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(
    results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`),
  ).toEqual([])
}

test('crear hogar, invitar, aceptar, cambiar rol y salir', async ({ page, browser, baseURL }) => {
  const owner = `owner-${Date.now()}@example.com`
  const guest = `guest-${Date.now()}@example.com`

  await signUp(page, 'Ane Propietaria', owner)
  await page.goto('/hogares/nuevo')
  await page.getByLabel('Nombre del hogar').fill('Casa Prueba')
  await page.getByRole('button', { name: 'Crear hogar' }).click()
  await expect(page.getByRole('heading', { name: 'Casa Prueba' })).toBeVisible()

  // La compra del hogar: añadir en portada.
  const sheet = page.getByRole('region', { name: 'Añadir productos' })
  await sheet.getByLabel('Añadir producto', { exact: true }).click()
  await sheet.getByRole('button', { name: 'Leche', exact: true }).click()
  await expect(sheet.getByRole('button', { name: /^Leche/, pressed: true })).toBeVisible()
  await sheet.getByLabel('Añadir producto', { exact: true }).fill('quinoa roja')
  await sheet.getByRole('button', { name: 'Crear «quinoa roja»' }).click()
  // El texto sin añadir y el catálogo abierto sobreviven a una recarga.
  await sheet.getByLabel('Añadir producto', { exact: true }).fill('arroz int')
  await page.reload()
  await expect(sheet.getByLabel('Añadir producto', { exact: true })).toHaveValue('arroz int')
  await sheet.getByRole('button', { name: 'Cerrar catálogo' }).click()
  // Quitar de la lista lo deja en «Añadidos recientemente».
  await page.getByRole('button', { name: 'Marcar comprado: Quinoa roja' }).waitFor()
  await expect(page.getByRole('button', { name: 'Marcar comprado: Leche' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Marcar comprado: Quinoa roja' })).toBeVisible()

  // Despensa: guardar un lote, consumir una parte y ver el resultado.
  await page.goto('/despensa')
  await page.getByLabel('Guardar producto', { exact: true }).click()
  const add = page.getByRole('dialog', { name: 'Añadir a la despensa' })
  await add.getByLabel('Buscar producto').fill('Leche')
  await add.getByRole('button', { name: 'Leche', exact: true }).click()
  await add.getByLabel('Cantidad', { exact: true }).fill('2')
  await add.getByLabel('Unidad').selectOption('L')
  await add.getByRole('button', { name: 'Sin fecha' }).click()
  await add.getByRole('button', { name: 'Guardar lote' }).click()
  await page.getByRole('button', { name: /Leche/ }).click()
  const lot = page.getByRole('dialog', { name: /Leche/ })
  await expect(lot.getByText('1 lote · 2 L')).toBeVisible()
  await lot.getByRole('button', { name: 'Consumir' }).click()
  await expect(lot.getByText('1 lote · 1 L')).toBeVisible()
  await lot.getByRole('button', { name: 'Cerrar' }).click()

  // Recetas y menú: crear receta, planificarla y generar la lista sin tocar la despensa.
  await page.goto('/recetas/nueva')
  await page.getByLabel('Nombre', { exact: true }).fill('Arroz con leche')
  await page.getByLabel('Ingrediente', { exact: true }).fill('Leche')
  await page.getByLabel('Cantidad', { exact: true }).fill('500')
  await page.getByLabel('Unidad', { exact: true }).selectOption('ml')
  await page.getByRole('textbox', { name: 'Paso 1' }).fill('Cocer el arroz en la leche')
  await page.getByRole('button', { name: 'Guardar receta' }).click()
  await expect(page.getByRole('heading', { name: 'Arroz con leche' })).toBeVisible()

  // Biblioteca pública: publicar una copia, verla en la biblioteca y retirarla.
  await page.getByRole('button', { name: 'Publicar en la biblioteca…' }).click()
  await page.getByLabel('Nombre público').fill('Ane Prueba')
  await page.getByLabel('Confirmo que es mía').check()
  await page.getByRole('button', { name: 'Publicar', exact: true }).click()
  await expect(page.getByText('Receta publicada en la biblioteca.')).toBeVisible()
  await page.getByRole('link', { name: '‹ Recetas' }).click()
  await page.getByRole('button', { name: 'Biblioteca pública' }).click()
  await expect(page.getByText(/por Ane Prueba/)).toBeVisible()
  await audit(page)
  await page.getByRole('link', { name: /Arroz con leche/ }).click()
  await page.getByRole('button', { name: 'Retirar de la biblioteca' }).click()
  await page.getByRole('button', { name: 'Retirar', exact: true }).click()
  await page.getByRole('link', { name: /Arroz con leche/ }).click()
  await expect(page.getByRole('heading', { name: 'Arroz con leche' })).toBeVisible()
  await page.getByRole('link', { name: 'Añadir al menú' }).click()
  await page
    .getByRole('dialog', { name: 'Añadir al menú' })
    .getByRole('button', { name: /Arroz con leche/ })
    .click()
  await page.getByRole('button', { name: 'Generar lista de la compra' }).click()
  const menu = page.getByRole('dialog', { name: 'Lista de la compra' })
  await expect(menu.getByText('Leche', { exact: true })).toBeVisible()
  await expect(menu.getByText('Puede que ya tengas')).toBeVisible()
  await menu.getByRole('button', { name: 'Cerrar' }).click()

  await audit(page)

  // Quincena: ampliar el plan a 14 días y copiar la semana 1 a la 2.
  await page.getByRole('button', { name: 'Quincena', exact: true }).click()
  await expect(page.getByText(/^Quincena /)).toBeVisible()
  await page.getByRole('button', { name: 'Copiar semana 1 a la semana 2' }).click()
  await expect(page.getByRole('button', { name: /con comidas/ })).toHaveCount(2)

  // Batch cooking: lista de preparación desde el menú.
  await page.getByRole('link', { name: /Preparación/ }).click()
  await page.getByRole('button', { name: 'Crear lista de preparación' }).click()
  await page.getByRole('checkbox', { name: 'Cocinar Arroz con leche' }).check()
  await expect(page.getByText('1 de 1 tareas hechas')).toBeVisible()

  // Tareas: crear una semanal y completarla; la siguiente aparece en Próximas.
  await page.goto('/tareas')
  await page.getByRole('button', { name: '＋ Nueva tarea' }).click()
  await page.getByLabel('Título').fill('Sacar la basura')
  await page.getByRole('button', { name: 'Cada semana' }).click()
  await page.getByRole('button', { name: 'Guardar tarea' }).click()
  await expect(page.getByText('Sacar la basura')).toBeVisible()
  await audit(page)
  await page.getByRole('button', { name: '✓ Completar' }).click()
  await page.getByRole('button', { name: 'Próximas' }).click()
  await expect(page.getByText('Sacar la basura')).toBeVisible()

  // Actividades: lanzar una lavadora y comprobar que el servidor la marca en marcha.
  await page.goto('/actividades')
  await page.getByRole('button', { name: '＋ Iniciar actividad' }).click()
  await page.getByRole('button', { name: 'Iniciar', exact: true }).click()
  await expect(page.getByText('En marcha').first()).toBeVisible()
  await page.getByRole('button', { name: 'Ya está' }).click()
  await expect(page.getByText('✓ Finalizada')).toBeVisible()

  // Mascotas: ficha mínima con un recordatorio.
  await page.goto('/mascotas')
  await page.getByRole('button', { name: '＋ Nueva mascota' }).click()
  await page.getByLabel('Nombre', { exact: true }).fill('Toby')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByRole('region', { name: 'Toby' })).toBeVisible()
  await page.getByRole('button', { name: '＋ Recordatorio' }).click()
  await page.getByLabel('Recordatorio', { exact: true }).fill('Antiparasitario')
  await page.getByLabel('Fecha', { exact: true }).fill('2030-01-15')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByText('Antiparasitario')).toBeVisible()

  // Avisos: la actividad que termina por tiempo avisa a quien lo pidió.
  await page.goto('/actividades')
  await page.getByRole('button', { name: '＋ Iniciar actividad' }).click()
  await page.getByLabel('Duración (min)').fill('1')
  await page.getByRole('button', { name: 'Iniciar', exact: true }).click()
  await page.getByRole('button', { name: 'Ya está' }).click()
  await page.goto('/avisos')
  await expect(page.getByRole('heading', { name: 'Avisos' })).toBeVisible()
  await page.getByRole('link', { name: 'Preferencias de avisos' }).click()
  await expect(page.getByRole('region', { name: 'Avisos en este dispositivo' })).toBeVisible()
  await page.getByRole('button', { name: 'Guardar preferencias' }).click()
  await expect(page.getByText('Preferencias guardadas.')).toBeVisible()

  // Importar desde texto: lector sin IA que precarga el formulario como borrador.
  await page.goto('/recetas')
  await page.getByRole('link', { name: 'Importar desde documento' }).click()
  await page
    .getByLabel(/pega el texto/)
    .fill(
      'Tortilla de patata\nINGREDIENTES (2 personas)\n3 huevos\n200 g de patata\nPASOS\nFríe la patata.',
    )
  await page.getByRole('button', { name: 'Crear borrador' }).click()
  await expect(page.getByLabel('Nombre', { exact: true })).toHaveValue('Tortilla de patata')
  await expect(page.getByText('Borrador importado')).toBeVisible()
  await page.goto('/')

  await page.getByRole('link', { name: 'Hogar', exact: true }).click()
  await page.getByRole('link', { name: 'Invitar a alguien' }).click()
  await page.getByLabel('Correo de la persona').fill(guest)
  await page.getByRole('button', { name: 'Crear enlace' }).click()
  const link = (await page.getByText('/invitacion#').textContent())?.trim() ?? ''
  expect(link).toContain('/invitacion#')

  const other = await (await browser.newContext(baseURL ? { baseURL } : {})).newPage()
  await signUp(other, 'Jon Invitado', guest)
  await other.goto(link)
  await other.getByRole('button', { name: 'Aceptar invitación' }).click()
  await expect(other.getByRole('heading', { name: 'Casa Prueba' })).toBeVisible()
  expect(other.url()).not.toContain('#')
  await other.getByRole('button', { name: 'Marcar comprado: Leche' }).click()
  await expect(other.getByRole('button', { name: 'Volver a añadir: Leche' })).toBeVisible()
  // Tras comprar se ofrece guardar en la despensa, con el producto ya elegido.
  await other.getByRole('link', { name: 'Guardar en la despensa' }).click()
  await expect(other.getByRole('heading', { name: 'Nuevo lote de Leche' })).toBeVisible()

  // Foto de perfil: se sube, se ve en Miembros y se puede quitar.
  await other.goto('/perfil')
  await other.getByLabel('Elegir foto').setInputFiles({
    name: 'foto.png',
    mimeType: 'image/png',
    buffer: Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      'base64',
    ),
  })
  await expect(other.getByRole('img', { name: 'Foto de Jon Invitado' })).toBeVisible()
  await page.goto(page.url().replace(/invitar$/, 'miembros'))
  await expect(page.getByRole('img', { name: 'Foto de Jon Invitado' })).toBeVisible()
  await other.getByRole('button', { name: 'Quitar foto' }).click()
  await expect(other.getByRole('img', { name: 'Foto de Jon Invitado' })).toBeHidden()
  await other.goto('/')

  await page.getByRole('link', { name: 'Invitar a alguien' }).click()
  await page.getByRole('link', { name: '← Miembros' }).click()
  await page.getByRole('link', { name: 'Gestionar a Jon Invitado' }).click()
  await page.getByLabel('Rol').selectOption('viewer')
  await page.getByRole('button', { name: 'Guardar rol' }).click()
  await expect(page.getByText('Solo lectura')).toBeVisible()

  await other.reload()
  await expect(other.getByText('Tienes acceso de solo lectura.')).toBeVisible()
  await expect(other.getByRole('region', { name: 'Añadir productos' })).toBeHidden()
  await other.getByRole('link', { name: 'Más' }).click()
  await other.getByRole('link', { name: 'Ajustes del hogar' }).click()
  await other.getByRole('button', { name: 'Salir del hogar' }).click()
  await other.getByRole('button', { name: 'Salir del hogar' }).click()
  await expect(other.getByText('Personal · solo tú')).toBeVisible()
})
