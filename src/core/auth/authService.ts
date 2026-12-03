import { getSupabase } from '@/infrastructure/supabase/client'

const url = (path: string) => `${window.location.origin}${path}`

function check({ error }: { error: Error | null }) {
  if (error) throw error
}

export const authService = {
  async currentUserId(): Promise<string | null> {
    const { data, error } = await getSupabase().auth.getSession()
    if (error) throw error
    return data.session?.user.id ?? null
  },
  onChange(listener: (userId: string | null) => void) {
    // No llamar a Supabase dentro del callback: puede bloquear el cliente.
    getSupabase().auth.onAuthStateChange((_event, session) => listener(session?.user.id ?? null))
  },
  async signUp(displayName: string, email: string, password: string) {
    check(
      await getSupabase().auth.signUp({
        email,
        password,
        options: { data: { display_name: displayName }, emailRedirectTo: url('/bienvenida') },
      }),
    )
  },
  async resendConfirmation(email: string) {
    check(
      await getSupabase().auth.resend({
        type: 'signup',
        email,
        options: { emailRedirectTo: url('/bienvenida') },
      }),
    )
  },
  async signIn(email: string, password: string) {
    check(await getSupabase().auth.signInWithPassword({ email, password }))
  },
  async signOut() {
    check(await getSupabase().auth.signOut({ scope: 'local' }))
  },
  async requestPasswordReset(email: string) {
    check(
      await getSupabase().auth.resetPasswordForEmail(email, {
        redirectTo: url('/nueva-contrasena'),
      }),
    )
  },
  async updatePassword(password: string) {
    check(await getSupabase().auth.updateUser({ password }))
  },
}
