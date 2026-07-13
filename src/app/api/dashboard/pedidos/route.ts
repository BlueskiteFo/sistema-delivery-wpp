import { NextResponse } from 'next/server'
import { createSupabaseServiceClient } from '@/lib/supabase-service'

export async function GET() {
  const supabase = createSupabaseServiceClient()

  // Auto-cancelar pedidos en problema_stock con más de 2 horas sin respuesta del cliente
  const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString()
  await supabase
    .from('pedidos')
    .update({ estado: 'cancelado' })
    .eq('estado', 'problema_stock')
    .not('problema_stock_at', 'is', null)
    .lt('problema_stock_at', twoHoursAgo)

  const { data, error } = await supabase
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
      comprobante_url,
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
    .order('created_at', { ascending: true })

  if (error) {
    return NextResponse.json({ data: null, error: 'Error al obtener los pedidos' }, { status: 500 })
  }

  return NextResponse.json({ data, error: null })
}
