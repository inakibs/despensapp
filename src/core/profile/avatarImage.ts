const SIZE = 512
const MAX_INPUT = 10 * 1024 * 1024
const TYPES = ['image/jpeg', 'image/png', 'image/webp']

export function squareCrop(width: number, height: number) {
  const side = Math.min(width, height)
  return { x: (width - side) / 2, y: (height - side) / 2, side }
}

export function imageProblem(file: Pick<File, 'type' | 'size'>): string | null {
  if (!TYPES.includes(file.type)) return 'Ese formato no sirve. Usa JPG, PNG o WebP.'
  if (file.size > MAX_INPUT) return 'La imagen supera los 10 MB.'
  return null
}

/** Recorta en cuadrado y vuelve a codificar, lo que descarta los metadatos (ubicación). */
export async function toAvatar(file: File): Promise<Blob> {
  const problem = imageProblem(file)
  if (problem) throw new Error(problem)
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  const { x, y, side } = squareCrop(bitmap.width, bitmap.height)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = Math.min(side, SIZE)
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Sin canvas')
  context.fillStyle = '#fff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(bitmap, x, y, side, side, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('No se pudo convertir'))),
      'image/jpeg',
      0.85,
    ),
  )
}
