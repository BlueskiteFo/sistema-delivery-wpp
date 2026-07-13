import 'server-only'
import { createSupabaseServiceClient } from '@/lib/supabase-service'
import type { Database } from '@/types/database'

type ProductoRow = Database['public']['Tables']['productos']['Row']

export type ProductoResumen = Pick<ProductoRow, 'id' | 'nombre' | 'precio' | 'activo'>

export async function getProductosByIds(
  ids: string[]
): Promise<{ data: ProductoResumen[]; error: string | null }> {
  if (ids.length === 0) return { data: [], error: null }

  const supabase = createSupabaseServiceClient()
  const { data, error } = await supabase
    .from('productos')
    .select('id, nombre, precio, activo')
    .in('id', ids)

  if (error) return { data: [], error: error.message }
  return { data: data ?? [], error: null }
}
