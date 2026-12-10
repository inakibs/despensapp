<script setup lang="ts">
import { ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import AppNotice from '@/shared/components/AppNotice.vue'
import { useAction } from '@/shared/composables/useAction'
import { IMPORT_ERRORS, keepDraft, toDraft } from './recipeImport'
import { ImportError, recipesRepository } from './recipesRepository'

defineProps<{ readonly: boolean }>()
const router = useRouter()
const { busy, error, run } = useAction()
const file = ref<File | null>(null)
const text = ref('')
const message = ref('')

function pick(event: Event) {
  file.value = (event.target as HTMLInputElement).files?.[0] ?? null
}

async function read() {
  message.value = ''
  const source = file.value ? { file: file.value } : { text: text.value }
  if (!file.value && !text.value.trim()) {
    message.value = 'Elige un documento o pega el texto de la receta.'
    return
  }
  let draft: ReturnType<typeof toDraft> | null = null
  const ok = await run(async () => {
    try {
      draft = toDraft(await recipesRepository.importDocument(source))
    } catch (cause) {
      if (cause instanceof ImportError) message.value = IMPORT_ERRORS[cause.code] ?? ''
      throw cause
    }
  }, 'No se pudo leer el documento. Inténtalo de nuevo.')
  if (ok && draft) {
    keepDraft(draft)
    await router.push({ name: 'recipe-new' })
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
      Sube un documento tuyo y lo convertimos en un borrador. Lo revisas antes de guardar; la receta
      será privada y el archivo no se guarda.
    </p>
    <label class="grid gap-1 text-sm font-medium">
      Documento (.docx, .pdf o .txt, máx. 4 MB)
      <input class="input" type="file" accept=".docx,.pdf,.txt" @change="pick" />
      <span class="font-normal text-muted"
        >En Google Docs: Archivo › Descargar › Microsoft Word.</span
      >
    </label>
    <label class="grid gap-1 text-sm font-medium">
      …o pega el texto
      <textarea v-model="text" class="input" rows="6" maxlength="20000" />
    </label>
    <p class="text-sm text-muted">
      El contenido se envía a un servicio de IA para leerlo. No subas documentos que no quieras
      compartir con él.
    </p>
    <AppNotice v-if="message || error" tone="error">{{ message || error }}</AppNotice>
    <button class="btn" type="submit" :disabled="busy">
      {{ busy ? 'Leyendo…' : 'Leer documento' }}
    </button>
  </form>
</template>
