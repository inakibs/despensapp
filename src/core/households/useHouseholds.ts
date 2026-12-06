import { useLoad } from '@/shared/composables/useLoad'
import { sessionUserId } from '@/core/auth/session'
import { clearContext, PERSONAL, readContext, saveContext } from './activeContext'
import { forgetToken, pendingToken } from './pendingInvitation'
import { avatarRepository } from '@/core/profile/avatarRepository'
import { householdRepository as repository } from './householdRepository'
import { isSoleOwner, type InviteRole, type Role } from './households'

function userId(): string {
  if (!sessionUserId.value) throw new Error('Sin sesión')
  return sessionUserId.value
}

export const selectContext = (householdId: string | null) => saveContext(userId(), householdId)

/** Mis hogares y el espacio activo. */
export function useSpaces() {
  return useLoad(async () => {
    const households = await repository.listMine(userId())
    const stored = readContext(userId())
    // Sin elección previa se abre el primer hogar; el espacio personal solo si se elige.
    const active =
      stored === PERSONAL
        ? null
        : (households.find((h) => h.id === stored) ?? households[0] ?? null)
    return { households, active }
  })
}

/** Un hogar concreto, con sus miembros e invitaciones (vacías si no hay permiso). */
export function useHousehold(householdId: string) {
  const state = useLoad(async () => {
    const mine = await repository.listMine(userId())
    const household = mine.find((h) => h.id === householdId)
    if (!household) throw new Error('Sin acceso')
    const [members, invitations] = await Promise.all([
      repository.members(householdId),
      repository.pendingInvitations(householdId),
    ])
    const paths = members.flatMap((m) => (m.avatarPath ? [m.avatarPath] : []))
    const avatars = await avatarRepository.urls(paths).catch(() => new Map<string, string>())
    return {
      household,
      members,
      avatars,
      invitations,
      userId: userId(),
      soleOwner: isSoleOwner(members, userId()),
    }
  })
  return {
    ...state,
    rename: (name: string) => repository.rename(householdId, name),
    setStatus: (status: 'active' | 'archived') => repository.setStatus(householdId, status),
    setMember: (member: string, role: Role | null) =>
      repository.setMember(householdId, member, role),
    invite: (email: string, role: InviteRole) => repository.invite(householdId, email, role),
    revoke: (invitationId: string) => repository.revoke(invitationId),
    async leave() {
      await repository.leave(householdId)
      clearContext(userId())
    },
  }
}

export async function createHousehold(name: string) {
  selectContext(await repository.create(name))
}

export async function acceptPendingInvitation() {
  const token = pendingToken()
  if (!token) throw new Error('Sin invitación')
  selectContext(await repository.accept(token))
  forgetToken()
}
