import { describe, expect, it } from 'vitest'
import { MAX_TEXT, clip, docxXmlToText } from './text'

describe('docxXmlToText', () => {
  it('une los runs de un párrafo y separa párrafos', () => {
    const xml =
      '<w:p><w:r><w:t>1kg de </w:t></w:r><w:r><w:t>alitas</w:t></w:r></w:p><w:p><w:r><w:t>5 dientes de ajo</w:t></w:r></w:p>'
    expect(docxXmlToText(xml)).toBe('1kg de alitas\n5 dientes de ajo')
  })
  it('decodifica entidades y conserva tabulaciones', () => {
    expect(docxXmlToText('<w:p><w:t>Sal &amp; pimienta</w:t><w:tab/><w:t>&#189;</w:t></w:p>')).toBe(
      'Sal & pimienta\t½',
    )
  })
  it('no deja etiquetas anidadas', () => {
    expect(docxXmlToText('<w:p><w:t><<b>script>Hola</w:t></w:p>')).toBe('Hola')
  })
  it('no deja etiquetas', () => {
    expect(docxXmlToText('<w:p><w:pPr><w:b/></w:pPr><w:t>Hola</w:t></w:p>')).toBe('Hola')
  })
})

describe('clip', () => {
  it('limita el texto enviado al modelo', () => {
    expect(clip('a'.repeat(MAX_TEXT + 50)).length).toBe(MAX_TEXT)
  })
})
