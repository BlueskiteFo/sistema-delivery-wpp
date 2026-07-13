import 'server-only'
import { createSupabaseServiceClient } from '@/lib/supabase-service'
import type { Database } from '@/types/database'

type OtpCodigo = Database['public']['Tables']['otp_codigos']['Row']

export async function crearCodigo(params: {
  telefono: string
  codigoHash: string
  expiraAt: string
  clienteId?: string | null
}): Promise<{ data: OtpCodigo | null; error: string | null }> {
  const supabase = createSupabaseServiceClient()
  const { data, error } = await supabase
    .from('otp_codigos')
    .insert({
      telefono: params.telefono,
      codigo_hash: params.codigoHash,
      expira_at: params.expiraAt,
      cliente_id: params.clienteId ?? null,
    })
    .select()
    .single()

  if (error) return { data: null, error: error.message }
  return { data, error: null }
}

export async function getCodigoVigente(
  telefono: string
): Promise<{ data: OtpCodigo | null; error: string | null }> {
  const supabase = createSupabaseServiceClient()
  const { data, error } = await supabase
    .from('otp_codigos')
    .select('*')
    .eq('telefono', telefono)
    .is('usado_at', null)
    .gt('expira_at', new Date().toISOString())
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (error) return { data: null, error: error.message }
  return { data, error: null }
}

/**
 * Marca el OTP como usado de forma atómica (condicional: solo si no fue ya reclamado).
 * Retorna `data: true` si lo marcó (primera reclamación), `data: false` si ya estaba usado.
 * Usa RPC `marcar_otp_usado` para evitar la race condition de doble-uso.
 */
export async function marcarUsado(
  id: string
): Promise<{ data: boolean; error: string | null }> {
  const supabase = createSupabaseServiceClient()
  const { data, error } = await supabase.rpc('marcar_otp_usado', { p_id: id })

  if (error) return { data: false, error: error.message }
  return { data: data ?? false, error: null }
}

/**
 * Incrementa el contador de intentos de forma atómica usando UPDATE columna-relativo.
 * Evita la race condition del read-modify-write anterior.
 * Retorna el nuevo valor de `intentos`.
 */
export async function incrementarIntentos(
  id: string
): Promise<{ data: number | null; error: string | null }> {
  const supabase = createSupabaseServiceClient()
  const { data, error } = await supabase.rpc('incrementar_otp_intentos', { p_id: id })

  if (error) return { data: null, error: error.message }
  return { data: data ?? null, error: null }
}

export async function eliminarCodigo(
  id: string
): Promise<{ data: null; error: string | null }> {
  const supabase = createSupabaseServiceClient()
  const { error } = await supabase.from('otp_codigos').delete().eq('id', id)

  if (error) return { data: null, error: error.message }
  return { data: null, error: null }
}

export async function contarSolicitudesRecientes(
  telefono: string,
  desde: Date
): Promise<{ data: number; error: string | null }> {
  const supabase = createSupabaseServiceClient()
  const { count, error } = await supabase
    .from('otp_codigos')
    .select('*', { count: 'exact', head: true })
    .eq('telefono', telefono)
    .gte('created_at', desde.toISOString())

  if (error) return { data: 0, error: error.message }
  return { data: count ?? 0, error: null }
}
