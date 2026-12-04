import { getSupabase } from '@/infrastructure/supabase/client'
import { profileSchema, type Profile, type ProfileChanges } from './profile'

const COLUMNS = 'display_name, timezone, avatar_path'

export const profileRepository = {
  async get(userId: string): Promise<Profile> {
    const { data, error } = await getSupabase()
      .from('profiles')
      .select(COLUMNS)
      .eq('id', userId)
      .single()
    if (error) throw error
    return profileSchema.parse(data)
  },
  async update(
    userId: string,
    changes: Partial<ProfileChanges & Pick<Profile, 'avatar_path'>>,
  ): Promise<Profile> {
    const { data, error } = await getSupabase()
      .from('profiles')
      .update(changes)
      .eq('id', userId)
      .select(COLUMNS)
      .single()
    if (error) throw error
    return profileSchema.parse(data)
  },
}
