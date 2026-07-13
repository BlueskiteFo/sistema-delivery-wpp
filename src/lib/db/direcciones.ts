import 'server-only'
import { createSupabaseServiceClient } from '@/lib/supabase-service'
import type { Database } from '@/types/database'

type Direccion = Database['public']['Tables']['direcciones']['Row']

export async function getDireccionDefault(
  clienteId: string
): Promise<{ data: Direccion | null; error: string | null }> {
  const supabase = createSupabaseServiceClient()
  const { data, error } = await supabase
    .from('direcciones')
    .select('*')
    .eq('cliente_id', clienteId)
    .eq('es_default', true)
    .maybeSingle()

  if (error) return { data: null, error: error.message }
  return { data, error: null }
}

export async function upsertDireccionDefault(
  clienteId: string,
  input: { direccion: string; lat: number | null; lng: number | null }
): Promise<{ data: null; error: string | null }> {
  const supabase = createSupabaseServiceClient()

  // Reemplaza la dirección default existente (el piloto soporta una sola).
  // Primero limpia el flag es_default anterior, luego hace upsert por cliente.
  const { data: existente } = await supabase
    .from('direcciones')
    .select('id')
    .eq('cliente_id', clienteId)
    .eq('es_default', true)
    .maybeSingle()

  if (existente) {
    const { error } = await supabase
      .from('direcciones')
      .update({
        direccion: input.direccion,
        lat: input.lat,
        lng: input.lng,
      })
      .eq('id', existente.id)

    if (error) return { data: null, error: error.message }
  } else {
    const { error } = await supabase.from('direcciones').insert({
      cliente_id: clienteId,
      direccion: input.direccion,
      lat: input.lat,
      lng: input.lng,
      es_default: true,
    })

    if (error) return { data: null, error: error.message }
  }

  return { data: null, error: null }
}
