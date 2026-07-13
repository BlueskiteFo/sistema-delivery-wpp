import { notFound } from 'next/navigation'
import { createSupabaseServiceClient } from '@/lib/supabase-service'
import { AjustePedido } from './AjustePedido'

export default async function AjustePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = createSupabaseServiceClient()

  const { data: pedido } = await supabase
    .from('pedidos')
    .select(
      `
      id,
      cliente_nombre,
      cliente_telefono,
      cliente_direccion,
      lat,
      lng,
      subtotal,
      costo_delivery,
      total,
      metodo_pago,
      estado,
      notas,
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
    .eq('id', id)
    .single()

  if (!pedido || pedido.estado !== 'problema_stock') notFound()

  // Disponibles: cantidad_disponible !== 0 (null = sin ajuste = disponible; > 0 = parcial)
  const itemsDisponibles = pedido.items_pedido.filter((item) => item.cantidad_disponible !== 0)
  // No disponibles: cantidad_disponible === 0
  const itemsNoDisponibles = pedido.items_pedido.filter((item) => item.cantidad_disponible === 0)

  return (
    <AjustePedido
      pedidoId={pedido.id}
      clienteNombre={pedido.cliente_nombre}
      clienteTelefono={pedido.cliente_telefono}
      clienteDireccion={pedido.cliente_direccion}
      lat={pedido.lat ? Number(pedido.lat) : null}
      lng={pedido.lng ? Number(pedido.lng) : null}
      notas={pedido.notas}
      mensajeStock={pedido.mensaje_stock}
      costoDelivery={Number(pedido.costo_delivery)}
      itemsDisponibles={itemsDisponibles}
      itemsNoDisponibles={itemsNoDisponibles}
    />
  )
}
