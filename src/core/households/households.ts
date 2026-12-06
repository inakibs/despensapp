import { z } from 'zod'

export const ROLES = ['owner', 'admin', 'member', 'viewer'] as const
export type Role = (typeof ROLES)[number]
export type InviteRole = Exclude<Role, 'owner'>

export const ROLE_LABELS: Record<Role, string> = {
  owner: 'Propietario',
  admin: 'Administrador',
  member: 'Miembro',
  viewer: 'Solo lectura',
}

export const membershipSchema = z
  .object({
    role: z.enum(ROLES),
    households: z.object({
      id: z.string(),
      name: z.string(),
      status: z.enum(['active', 'archived']),
    }),
  })
  .transform(({ role, households }) => ({ role, ...households }))
export type Household = z.infer<typeof membershipSchema>

export const memberSchema = z
  .object({
    user_id: z.string(),
    role: z.enum(ROLES),
    profiles: z
      .object({ display_name: z.string().nullable(), avatar_path: z.string().nullable() })
      .nullable(),
  })
  .transform(({ user_id, role, profiles }) => ({
    userId: user_id,
    role,
    name: profiles?.display_name ?? 'Sin nombre',
    avatarPath: profiles?.avatar_path ?? null,
  }))
export type Member = z.infer<typeof memberSchema>

export const invitationSchema = z.object({
  id: z.string(),
  email_normalized: z.string(),
  role: z.enum(ROLES),
  expires_at: z.string(),
})
export type Invitation = z.infer<typeof invitationSchema>

// Los permisos de aquí solo deciden qué se muestra; la base de datos es quien autoriza.
export function canManage(household: Pick<Household, 'role' | 'status'>): boolean {
  return household.status === 'active' && (household.role === 'owner' || household.role === 'admin')
}

export function assignableRoles(actor: Role): Role[] {
  if (actor === 'owner') return [...ROLES]
  return actor === 'admin' ? ['member', 'viewer'] : []
}

export function canManageMember(actor: Role, target: Role): boolean {
  return assignableRoles(actor).includes(target)
}

export function isSoleOwner(members: Member[], userId: string): boolean {
  const owners = members.filter((member) => member.role === 'owner')
  return owners.length === 1 && owners[0]?.userId === userId
}

const TOKEN = /^[0-9a-f]{64}$/

/** El token va en el fragmento para que no llegue a los registros del servidor. */
export const invitationLink = (origin: string, token: string) => `${origin}/invitacion#${token}`

export function parseInvitationToken(input: string): string | null {
  const value = input.trim()
  const token = value.slice(value.indexOf('#') + 1)
  return TOKEN.test(token) ? token : null
}
