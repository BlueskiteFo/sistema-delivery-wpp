import 'server-only'

// ⚠️  ════════════════════════════════════════════════════════════════════════
//     SERVER-ONLY — NUNCA importar desde código que corra en el browser.
//     Este cliente usa SUPABASE_SERVICE_ROLE_KEY que bypassa RLS completamente.
//     Usos válidos:
//       - Triggers de onboarding (crear org inicial)
//       - Operaciones admin desde Server Actions / API Routes
//       - Procesar webhooks externos (pagos, etc.) después de validar firma HMAC
//     Si esta variable termina con prefijo NEXT_PUBLIC_ → bandera roja crítica.
// ════════════════════════════════════════════════════════════════════════════

import { createClient } from '@supabase/supabase-js'
import { publicEnv } from '@/lib/env/public'
import { serverEnv } from '@/lib/env/server'
import type { Database } from '@/types/database'

export function createSupabaseServiceClient() {
  return createClient<Database>(
    publicEnv.NEXT_PUBLIC_SUPABASE_URL,
    serverEnv.SUPABASE_SERVICE_ROLE_KEY,
    {
      // La service_role key es estática, no un JWT de usuario: no hay token que
      // refrescar ni sesión que persistir. Patrón oficial del cliente admin de Supabase.
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    }
  )
}
