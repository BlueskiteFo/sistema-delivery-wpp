import 'server-only'
import { createSupabaseServiceClient } from '@/lib/supabase-service'
import type { Database } from '@/types/database'

type Pedido = Database['public']['Tables']['pedidos']['Row']

export async function getPedidosByCliente(
  clienteId: string
): Promise<{ data: Pedido[]; error: string | null }> {
  const supabase = createSupabaseServiceClient()
  const { data, error } = await supabase
    .from('pedidos')
    .select('*')
    .eq('cliente_id', clienteId)
    .order('created_at', { ascending: false })

  if (error) return { data: [], error: error.message }
  return { data: data ?? [], error: null }
}

/**
 * Pedido más reciente del teléfono que está esperando pago (ADR-025 opción A).
 * Se usa para asociar un comprobante enviado por WhatsApp a su pedido.
 */
export async function getPedidoEsperandoPago(
  telefono: string
): Promise<{ data: Pick<Pedido, 'id' | 'cliente_nombre'> | null; error: string | null }> {
  const supabase = createSupabaseServiceClient()
  const { data, error } = await supabase
    .from('pedidos')
    .select('id, cliente_nombre')
    .eq('cliente_telefono', telefono)
    .eq('estado', 'esperando_pago')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (error) return { data: null, error: error.message }
  return { data, error: null }
}

export async function contarPedidosRecientes(
  telefono: string,
  desde: Date
): Promise<{ data: number; error: string | null }> {
  const supabase = createSupabaseServiceClient()
  const { count, error } = await supabase
    .from('pedidos')
    .select('*', { count: 'exact', head: true })
    .eq('cliente_telefono', telefono)
    .gte('created_at', desde.toISOString())

  if (error) return { data: 0, error: error.message }
  return { data: count ?? 0, error: null }
}
