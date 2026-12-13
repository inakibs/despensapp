// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { docxXmlToText, readDocxText, unzipEntry } from './docx'

const join = (...parts: Uint8Array[]) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
  let at = 0
  for (const part of parts) {
    out.set(part, at)
    at += part.length
  }
  return out
}

async function deflate(data: Uint8Array) {
  const stream = new Blob([data as BlobPart])
    .stream()
    .pipeThrough(new CompressionStream('deflate-raw'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

/** Zip mínimo de un fichero (sin CRC válido: el lector no lo comprueba). */
async function zip(name: string, content: Uint8Array, method: 0 | 8) {
  const data = method === 8 ? await deflate(content) : content
  const nameBytes = new TextEncoder().encode(name)
  const local = new Uint8Array(30)
  const lv = new DataView(local.buffer)
  lv.setUint32(0, 0x04034b50, true)
  lv.setUint16(8, method, true)
  lv.setUint32(18, data.length, true)
  lv.setUint32(22, content.length, true)
  lv.setUint16(26, nameBytes.length, true)
  const entry = join(local, nameBytes, data)
  const central = new Uint8Array(46)
  const cv = new DataView(central.buffer)
  cv.setUint32(0, 0x02014b50, true)
  cv.setUint16(10, method, true)
  cv.setUint32(20, data.length, true)
  cv.setUint32(24, content.length, true)
  cv.setUint16(28, nameBytes.length, true)
  const end = new Uint8Array(22)
  const ev = new DataView(end.buffer)
  ev.setUint32(0, 0x06054b50, true)
  ev.setUint16(8, 1, true)
  ev.setUint16(10, 1, true)
  ev.setUint32(12, 46 + nameBytes.length, true)
  ev.setUint32(16, entry.length, true)
  return join(entry, central, nameBytes, end)
}

const xml =
  '<w:p><w:r><w:t>1kg de alitas</w:t></w:r></w:p><w:p><w:r><w:t>Sal &amp; pimienta</w:t></w:r></w:p>'

describe('docx', () => {
  it('convierte el XML en párrafos', () => {
    expect(docxXmlToText(xml)).toBe('1kg de alitas\nSal & pimienta')
    expect(docxXmlToText('<w:p><w:t><<b>script>Hola</w:t></w:p>')).toBe('Hola')
  })
  it('lee ficheros comprimidos y sin comprimir', async () => {
    for (const method of [0, 8] as const) {
      const bytes = await zip('word/document.xml', new TextEncoder().encode(xml), method)
      const out = await unzipEntry(bytes, 'word/document.xml')
      expect(new TextDecoder().decode(out)).toBe(xml)
    }
  })
  it('lee el texto de un .docx', async () => {
    const bytes = await zip('word/document.xml', new TextEncoder().encode(xml), 8)
    expect(await readDocxText(new Blob([bytes as BlobPart]))).toBe('1kg de alitas\nSal & pimienta')
  })
  it('falla con ficheros que no son zip o sin documento', async () => {
    await expect(unzipEntry(new Uint8Array(10), 'word/document.xml')).rejects.toThrow()
    await expect(
      unzipEntry(await zip('otro.xml', new Uint8Array([1]), 0), 'word/document.xml'),
    ).rejects.toThrow()
  })
})
