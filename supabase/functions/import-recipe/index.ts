// Edge Function: convierte un documento (docx, pdf o texto) en un borrador de receta.
// No guarda el archivo ni escribe recetas: devuelve JSON para revisar en la app.
// Secretos: ANTHROPIC_API_KEY (supabase secrets set). Nunca se envía al navegador.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { unzipSync } from 'npm:fflate@0.8.2'
import {
  DAILY_LIMIT,
  MAX_FILE_BYTES,
  RECIPE_TOOL,
  SYSTEM_PROMPT,
  clip,
  docxXmlToText,
} from './text.ts'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json' },
  })

const MODEL = 'claude-haiku-5-5'
const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'

function decode(base64: string): Uint8Array {
  const bin = atob(base64)
  return Uint8Array.from(bin, (c) => c.charCodeAt(0))
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'method' }, 405)

  const auth = req.headers.get('Authorization') ?? ''
  const db = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_ANON_KEY') ?? '',
    {
      global: { headers: { Authorization: auth } },
    },
  )
  const { data: user } = await db.auth.getUser()
  if (!user.user) return json({ error: 'unauthorized' }, 401)

  let body: { text?: string; mime?: string; data?: string }
  try {
    body = await req.json()
  } catch {
    return json({ error: 'invalid' }, 400)
  }

  // Límite diario por persona (tabla con RLS, con su propio JWT).
  const since = new Date(Date.now() - 864e5).toISOString()
  const { count } = await db
    .from('recipe_imports')
    .select('id', { count: 'exact', head: true })
    .gte('created_at', since)
  if ((count ?? 0) >= DAILY_LIMIT) return json({ error: 'limit' }, 429)

  // Contenido para el modelo: texto, o PDF como documento.
  let content: unknown[]
  try {
    if (typeof body.text === 'string' && body.text.trim()) {
      content = [{ type: 'text', text: clip(body.text) }]
    } else if (typeof body.data === 'string' && body.data.length <= MAX_FILE_BYTES * 1.4) {
      const bytes = decode(body.data)
      if (bytes.length > MAX_FILE_BYTES) return json({ error: 'too_large' }, 413)
      if (body.mime === DOCX) {
        const xml = unzipSync(bytes, { filter: (f) => f.name === 'word/document.xml' })[
          'word/document.xml'
        ]
        if (!xml) return json({ error: 'unreadable' }, 422)
        content = [{ type: 'text', text: clip(docxXmlToText(new TextDecoder().decode(xml))) }]
      } else if (body.mime === 'application/pdf') {
        content = [
          {
            type: 'document',
            source: { type: 'base64', media_type: 'application/pdf', data: body.data },
          },
        ]
      } else {
        return json({ error: 'unsupported' }, 415)
      }
    } else {
      return json({ error: 'invalid' }, 400)
    }
  } catch {
    return json({ error: 'unreadable' }, 422)
  }

  await db.from('recipe_imports').insert({ user_id: user.user.id })

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': Deno.env.get('ANTHROPIC_API_KEY') ?? '',
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 3000,
      system: SYSTEM_PROMPT,
      tools: [RECIPE_TOOL],
      tool_choice: { type: 'tool', name: RECIPE_TOOL.name },
      messages: [{ role: 'user', content }],
    }),
  })
  if (!response.ok) return json({ error: 'provider' }, 502)
  const result = await response.json()
  const recipe = result.content?.find((block: { type: string }) => block.type === 'tool_use')?.input
  if (!recipe) return json({ error: 'provider' }, 502)
  // Sin registrar el contenido del documento ni de la receta.
  return json({ recipe })
})
