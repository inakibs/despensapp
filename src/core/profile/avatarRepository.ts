import { getSupabase } from '@/infrastructure/supabase/client'

const bucket = () => getSupabase().storage.from('avatars')

export const avatarRepository = {
  async upload(userId: string, image: Blob) {
    const path = `${userId}/${crypto.randomUUID()}.jpg`
    const { error } = await bucket().upload(path, image, { contentType: 'image/jpeg' })
    if (error) throw error
    return path
  },
  async remove(path: string) {
    const { error } = await bucket().remove([path])
    if (error) throw error
  },
  /** URLs temporales por ruta; el bucket es privado. */
  async urls(paths: string[]) {
    const result = new Map<string, string>()
    if (!paths.length) return result
    const { data, error } = await bucket().createSignedUrls(paths, 3600)
    if (error) throw error
    for (const { path, signedUrl } of data) if (path && signedUrl) result.set(path, signedUrl)
    return result
  },
}
