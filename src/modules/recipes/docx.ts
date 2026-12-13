/** Lee el texto de un .docx en el navegador (zip + DecompressionStream), sin dependencias. */

const entities: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }

/** Quita etiquetas hasta que no queda ninguna. */
function stripTags(input: string) {
  let text = input
  let previous: string
  do {
    previous = text
    text = text.replace(/<[^<>]*>/g, '')
  } while (text !== previous)
  return text
}

export function docxXmlToText(xml: string) {
  const withBreaks = xml
    .replace(/<w:tab\b[^>]*\/>/g, '\t')
    .replace(/<w:br\b[^>]*\/>/g, '\n')
    .replace(/<\/w:p>/g, '\n')
  return stripTags(withBreaks)
    .replace(/&(amp|lt|gt|quot|apos);/g, (_, name: string) => entities[name] ?? '')
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

export class DocxError extends Error {}

/** Extrae un fichero del zip leyendo el directorio central. Admite «stored» y «deflate». */
export async function unzipEntry(bytes: Uint8Array, wanted: string) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  let end = -1
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65_557); i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      end = i
      break
    }
  }
  if (end < 0) throw new DocxError('zip')
  let offset = view.getUint32(end + 16, true)
  const count = view.getUint16(end + 10, true)
  const decoder = new TextDecoder()
  for (let n = 0; n < count; n++) {
    if (view.getUint32(offset, true) !== 0x02014b50) throw new DocxError('zip')
    const method = view.getUint16(offset + 10, true)
    const size = view.getUint32(offset + 20, true)
    const nameLength = view.getUint16(offset + 28, true)
    const extraLength = view.getUint16(offset + 30, true)
    const commentLength = view.getUint16(offset + 32, true)
    const local = view.getUint32(offset + 42, true)
    const name = decoder.decode(bytes.subarray(offset + 46, offset + 46 + nameLength))
    if (name === wanted) {
      const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true)
      const data = bytes.subarray(start, start + size)
      if (method === 0) return data
      if (method !== 8) throw new DocxError('zip')
      const stream = new Blob([data as BlobPart])
        .stream()
        .pipeThrough(new DecompressionStream('deflate-raw'))
      return new Uint8Array(await new Response(stream).arrayBuffer())
    }
    offset += 46 + nameLength + extraLength + commentLength
  }
  throw new DocxError('missing')
}

export async function readDocxText(file: Blob) {
  const bytes = new Uint8Array(await file.arrayBuffer())
  const xml = await unzipEntry(bytes, 'word/document.xml')
  return docxXmlToText(new TextDecoder().decode(xml))
}
