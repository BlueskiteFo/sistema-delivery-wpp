import { NextResponse } from 'next/server'
import { z } from 'zod'
import { createSupabaseServiceClient } from '@/lib/supabase-service'
import { sendWhatsApp } from '@/lib/whatsapp'

const bodySchema = z.object({
  motorizado_id: z.string().uuid('motorizado_id inválido'),
})

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = createSupabaseServiceClient()

  const json: unknown = await request.json().catch(() => null)
  const parsed = bodySchema.safeParse(json)
  if (!parsed.success) {
    return NextResponse.json(
      { data: null, error: 'motorizado_id es requerido y debe ser un UUID válido' },
      { status: 400 }
    )
  }
  const { motorizado_id } = parsed.data

  const { data: pedido } = await supabase
    .from('pedidos')
    .select(
      'estado, cliente_nombre, cliente_telefono, cliente_direccion, lat, lng, costo_delivery, metodo_pago'
    )
    .eq('id', id)
    .single()

  if (!pedido) {
    return NextResponse.json({ data: null, error: 'Pedido no encontrado' }, { status: 404 })
  }

  if (pedido.estado !== 'pendiente') {
    return NextResponse.json(
      { data: null, error: `Transición inválida desde estado: ${pedido.estado}` },
      { status: 409 }
    )
  }

  const { data: motorizado } = await supabase
    .from('motorizados')
    .select('telefono, nombre, activo')
    .eq('id', motorizado_id)
    .single()

  if (!motorizado || !motorizado.activo) {
    return NextResponse.json(
      { data: null, error: 'Motorizado no encontrado o inactivo' },
      { status: 400 }
    )
  }

  const { error } = await supabase
    .from('pedidos')
    .update({
      estado: 'entregado',
      entregado_at: new Date().toISOString(),
      motorizado_id,
    })
    .eq('id', id)

  if (error) {
    return NextResponse.json(
      { data: null, error: 'Error al actualizar el pedido' },
      { status: 500 }
    )
  }

  const metodoLabel =
    pedido.metodo_pago === 'contra_entrega'
      ? 'Contra entrega (cobrar al cliente)'
      : 'Ya pagado (digital)'
  const mapsLink =
    pedido.lat && pedido.lng ? `\nhttps://maps.google.com/?q=${pedido.lat},${pedido.lng}` : ''

  const mensaje =
    `🛵 *Nuevo delivery asignado*\n\n` +
    `👤 Cliente: ${pedido.cliente_nombre}\n` +
    `📞 Teléfono: ${pedido.cliente_telefono}\n` +
    `📍 Dirección: ${pedido.cliente_direccion}${mapsLink}\n` +
    `💰 Tu pago por delivery: S/ ${pedido.costo_delivery.toFixed(2)}\n` +
    `💳 Pago: ${metodoLabel}`

  try {
    await sendWhatsApp(motorizado.telefono, mensaje)
  } catch (err) {
    console.error('[entregar] Error enviando WhatsApp al motorizado:', err)
  }

  return NextResponse.json({ data: { id, estado: 'entregado' }, error: null })
}
