import { z } from 'zod'
import { getSupabase } from '@/infrastructure/supabase/client'
import {
  invitationSchema,
  membershipSchema,
  memberSchema,
  type InviteRole,
  type Role,
} from './households'

async function rpc(name: string, args: Record<string, unknown>): Promise<unknown> {
  const { data, error } = await getSupabase().rpc(name, args)
  if (error) throw error
  return data
}

export const householdRepository = {
  async listMine(userId: string) {
    const { data, error } = await getSupabase()
      .from('household_members')
      .select('role, households(id, name, status)')
      .eq('user_id', userId)
      .eq('status', 'active')
      .order('joined_at')
    if (error) throw error
    return z.array(membershipSchema).parse(data)
  },
  async members(householdId: string) {
    const { data, error } = await getSupabase()
      .from('household_members')
      .select('user_id, role, profiles(display_name, avatar_path)')
      .eq('household_id', householdId)
      .eq('status', 'active')
      .order('joined_at')
    if (error) throw error
    return z.array(memberSchema).parse(data)
  },
  async pendingInvitations(householdId: string) {
    const { data, error } = await getSupabase()
      .from('household_invitations')
      .select('id, email_normalized, role, expires_at')
      .eq('household_id', householdId)
      .is('accepted_at', null)
      .is('revoked_at', null)
      .gt('expires_at', new Date().toISOString())
      .order('created_at')
    if (error) throw error
    return z.array(invitationSchema).parse(data)
  },
  async create(name: string) {
    return z.string().parse(await rpc('create_household', { p_name: name }))
  },
  async rename(householdId: string, name: string) {
    const { error } = await getSupabase()
      .from('households')
      .update({ name })
      .eq('id', householdId)
      .select('id')
      .single()
    if (error) throw error
  },
  async setStatus(householdId: string, status: 'active' | 'archived') {
    await rpc('set_household_status', { p_household: householdId, p_status: status })
  },
  async leave(householdId: string) {
    await rpc('leave_household', { p_household: householdId })
  },
  /** role null = quitar del hogar. */
  async setMember(householdId: string, userId: string, role: Role | null) {
    await rpc('set_member', { p_household: householdId, p_user: userId, p_role: role })
  },
  async invite(householdId: string, email: string, role: InviteRole) {
    const args = { p_household: householdId, p_email: email, p_role: role }
    return z.string().parse(await rpc('create_invitation', args))
  },
  async accept(token: string) {
    return z.string().parse(await rpc('accept_invitation', { p_token: token }))
  },
  async revoke(invitationId: string) {
    await rpc('revoke_invitation', { p_id: invitationId })
  },
}
