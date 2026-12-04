import { z } from 'zod'

export const profileSchema = z.object({
  display_name: z.string().nullable(),
  timezone: z.string(),
  avatar_path: z.string().nullable(),
})
export type Profile = z.infer<typeof profileSchema>
export type ProfileChanges = { display_name: string; timezone: string }
