import 'server-only'
import { createSupabaseServiceClient } from '@/lib/supabase-service'

/**
 * Última bienvenida enviada por el bot a este teléfono (ADR-034).
 * Retorna el timestamp ISO o null si nunca se le envió una.
 */
export async function getUltimaBienvenida(
  telefono: string
): Promise<{ data: string | null; error: string | null }> {
  const supabase = createSupabaseServiceClient()
  const { data, error } = await supabase
    .from('bot_bienvenidas')
    .select('ultima_enviada_at')
    .eq('telefono', telefono)
    .maybeSingle()

  if (error) return { data: null, error: error.message }
  return { data: data?.ultima_enviada_at ?? null, error: null }
}

/** Registra (upsert) que se envió una bienvenida a este teléfono ahora. */
export async function registrarBienvenida(
  telefono: string
): Promise<{ data: null; error: string | null }> {
  const supabase = createSupabaseServiceClient()
  const { error } = await supabase
    .from('bot_bienvenidas')
    .upsert({ telefono, ultima_enviada_at: new Date().toISOString() }, { onConflict: 'telefono' })

  if (error) return { data: null, error: error.message }
  return { data: null, error: null }
}
