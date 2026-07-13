import { createSupabaseServiceClient } from '@/lib/supabase-service'
import { PedidosDashboard } from './PedidosDashboard'
import type { PedidoActivo } from '@/hooks/usePedidosPolling'

export default async function DashboardPage() {
  const supabase = createSupabaseServiceClient()

  // Auto-cancelar pedidos en problema_stock con más de 2 horas sin respuesta del cliente.
  // Server Component dinámico — Date.now() en data-fetching es válido acá (no hay re-render).
  // eslint-disable-next-line react-hooks/purity
  const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString()
  await supabase
    .from('pedidos')
    .update({ estado: 'cancelado' })
    .eq('estado', 'problema_stock')
    .not('problema_stock_at', 'is', null)
    .lt('problema_stock_at', twoHoursAgo)

  const [{ data }, { data: productosSinStock }] = await Promise.all([
    supabase
      .from('pedidos')
      .select(
        `
        id,
        cliente_nombre,
        cliente_telefono,
        cliente_direccion,
        subtotal,
        costo_delivery,
        total,
        metodo_pago,
        estado,
        notas,
        created_at,
        mensaje_stock,
        items_pedido (
          id,
          producto_id,
          nombre_producto,
          cantidad,
          precio_unitario,
          cantidad_disponible
        )
      `
      )
      .in('estado', ['recibido', 'esperando_pago', 'pendiente', 'problema_stock'])
      .order('created_at', { ascending: true }),
    supabase
      .from('productos')
      .select('id, nombre')
      .eq('activo', false)
      .eq('visible', true)
      .order('nombre', { ascending: true }),
  ])

  return (
    <PedidosDashboard
      initialData={(data ?? []) as PedidoActivo[]}
      productosSinStock={productosSinStock ?? []}
    />
  )
}
