import { getSupabase } from '@/infrastructure/supabase/client'
import type { SubscriptionKeys } from './push'

async function rpc(name: string, args: Record<string, unknown>) {
  const { error } = await getSupabase().rpc(name, args)
  if (error) throw error
}

export const pushRepository = {
  subscribe: (k: SubscriptionKeys) =>
    rpc('push_subscribe', { p_endpoint: k.endpoint, p_p256dh: k.p256dh, p_auth: k.auth }),
  unsubscribe: (endpoint: string) => rpc('push_unsubscribe', { p_endpoint: endpoint }),
}
