import 'server-only'
import { createSupabaseServiceClient } from '@/lib/supabase-service'
import type { Database } from '@/types/database'

type Cliente = Database['public']['Tables']['clientes']['Row']

export async function getClienteByDni(
  dni: string
): Promise<{ data: Cliente | null; error: string | null }> {
  const supabase = createSupabaseServiceClient()
  const { data, error } = await supabase
    .from('clientes')
    .select('*')
    .eq('dni', dni)
    .maybeSingle()

  if (error) return { data: null, error: error.message }
  return { data, error: null }
}

export async function getClienteByTelefono(
  telefono: string
): Promise<{ data: Cliente | null; error: string | null }> {
  const supabase = createSupabaseServiceClient()
  const { data, error } = await supabase
    .from('clientes')
    .select('*')
    .eq('telefono', telefono)
    .maybeSingle()

  if (error) return { data: null, error: error.message }
  return { data, error: null }
}

export async function createCliente(input: {
  dni: string
  telefono: string
  nombre: string
  apellidos: string
  fecha_nacimiento?: string | null
  consentimiento_at: string
}): Promise<{ data: Cliente | null; error: string | null }> {
  const supabase = createSupabaseServiceClient()
  const { data, error } = await supabase
    .from('clientes')
    .insert({
      dni: input.dni,
      telefono: input.telefono,
      nombre: input.nombre,
      apellidos: input.apellidos,
      fecha_nacimiento: input.fecha_nacimiento ?? null,
      consentimiento_datos: true,
      consentimiento_at: input.consentimiento_at,
    })
    .select()
    .single()

  if (error) return { data: null, error: error.message }
  return { data, error: null }
}

export async function getClienteById(
  id: string
): Promise<{ data: Cliente | null; error: string | null }> {
  const supabase = createSupabaseServiceClient()
  const { data, error } = await supabase
    .from('clientes')
    .select('*')
    .eq('id', id)
    .maybeSingle()

  if (error) return { data: null, error: error.message }
  return { data, error: null }
}
