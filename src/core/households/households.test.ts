import { describe, expect, it } from 'vitest'
import {
  assignableRoles,
  canManage,
  canManageMember,
  invitationLink,
  isSoleOwner,
  parseInvitationToken,
} from './households'

const token = 'a1'.repeat(32)

describe('invitaciones', () => {
  it('recupera el token de un enlace, un fragmento o el token suelto', () => {
    for (const input of [invitationLink('https://app.example', token), `#${token}`, ` ${token} `])
      expect(parseInvitationToken(input)).toBe(token)
  })

  it.each(['', '#', 'https://app.example/invitacion', `${token}x`])('rechaza «%s»', (input) => {
    expect(parseInvitationToken(input)).toBeNull()
  })
})

describe('permisos visibles', () => {
  it('un administrador solo gestiona miembros y lectores', () => {
    expect(assignableRoles('admin')).toEqual(['member', 'viewer'])
    expect(canManageMember('admin', 'owner')).toBe(false)
    expect(canManageMember('owner', 'owner')).toBe(true)
    expect(assignableRoles('member')).toEqual([])
  })

  it('un hogar archivado no se gestiona', () => {
    expect(canManage({ role: 'owner', status: 'archived' })).toBe(false)
  })

  it('detecta al único propietario', () => {
    const owner = { userId: 'a', role: 'owner' as const, name: 'A', avatarPath: null }
    expect(isSoleOwner([owner], 'a')).toBe(true)
    expect(isSoleOwner([owner, { ...owner, userId: 'b' }], 'a')).toBe(false)
  })
})
