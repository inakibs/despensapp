<script setup lang="ts">
import { ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import AppNotice from '@/shared/components/AppNotice.vue'
import { readDocxText } from './docx'
import { parseRecipeText } from './documentParser'
import { keepDraft, toDraft } from './recipeImport'

defineProps<{ readonly: boolean }>()
const router = useRouter()
const text = ref('')
const message = ref('')
const busy = ref(false)

const CLAUDE_PROMPT = `Convierte la receta que te paso en JSON con esta forma exacta y responde solo con el JSON:
{"recipe":{"title":"","servings":4,"prep_minutes":null,"cook_minutes":null,"difficulty":null,
"ingredients":[{"name":"","quantity":null,"unit":null,"note":null}],"steps":[""],"tags":[],"notes":null,"corrections":[],"warnings":[]}}
Unidades permitidas: ud, g, kg, ml, L, pack, cda, cdta. Sin cantidad: quantity y unit a null. No inventes datos; corrige erratas y anótalas en "corrections".`

async function pick(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0]
  if (!file) return
  message.value = ''
  try {
    if (file.name.toLowerCase().endsWith('.docx')) text.value = await readDocxText(file)
    else if (file.name.toLowerCase().endsWith('.txt')) text.value = await file.text()
    else
      message.value =
        'Solo se leen documentos Word (.docx) o texto. Para un PDF, copia y pega el texto.'
  } catch {
    message.value = 'No se pudo leer el documento. Prueba a copiar y pegar el texto.'
  }
}

function read() {
  message.value = ''
  const content = text.value.trim()
  if (!content) {
    message.value = 'Elige un documento o pega el texto de la receta.'
    return
  }
  busy.value = true
  try {
    keepDraft(content.startsWith('{') ? toDraft(JSON.parse(content)) : parseRecipeText(content))
    void router.push({ name: 'recipe-new' })
  } catch {
    message.value =
      'No se pudo interpretar el texto. Revisa el formato (JSON de Claude o apartados INGREDIENTES / PASOS).'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <RouterLink class="btn-ghost w-auto justify-self-start" :to="{ name: 'recipes' }"
    >‹ Recetas</RouterLink
  >
  <h1 class="text-2xl font-semibold">Importar receta</h1>
  <AppNotice v-if="readonly" tone="info">No puedes crear recetas.</AppNotice>
  <form v-else class="grid gap-4" @submit.prevent="read">
    <p class="text-muted">
      Se lee en tu navegador: el documento no sale de tu equipo ni se guarda. El resultado es un
      borrador que revisas antes de guardar; la receta será privada.
    </p>
    <label class="grid gap-1 text-sm font-medium">
      Documento Word (.docx) o texto (.txt)
      <input class="input" type="file" accept=".docx,.txt" @change="pick" />
      <span class="font-normal text-muted"
        >En Google Docs: Archivo › Descargar › Microsoft Word.</span
      >
    </label>
    <label class="grid gap-1 text-sm font-medium">
      …o pega el texto (con apartados INGREDIENTES y PASOS)
      <textarea v-model="text" class="input" rows="8" maxlength="30000" />
    </label>
    <details class="text-sm">
      <summary class="cursor-pointer font-medium">¿Formato distinto? Usa Claude</summary>
      <p class="mt-2 text-muted">
        Pega en un chat de Claude el documento junto con estas instrucciones y pega aquí el JSON que
        te devuelva.
      </p>
      <pre
        class="mt-2 overflow-x-auto rounded-lg border border-border p-3 text-xs whitespace-pre-wrap"
        >{{ CLAUDE_PROMPT }}</pre>
    </details>
    <AppNotice v-if="message" tone="error">{{ message }}</AppNotice>
    <button class="btn" type="submit" :disabled="busy">Crear borrador</button>
  </form>
</template>
