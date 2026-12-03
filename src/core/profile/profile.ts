import { z } from 'zod'

export const profileSchema = z.object({
  display_name: z.string().nullable(),
  timezone: z.string(),
})
export type Profile = z.infer<typeof profileSchema>
export type ProfileChanges = { display_name: string; timezone: string }

export function initials(name: string | null): string {
  const words = (name ?? '').trim().split(/\s+/).filter(Boolean)
  return (
    words
      .slice(0, 2)
      .map((word) => [...word][0])
      .join('')
      .toUpperCase() || '?'
  )
}
