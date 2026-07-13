import { NextResponse } from 'next/server'
import { createSupabaseServiceClient } from '@/lib/supabase-service'
import { sendWhatsApp } from '@/lib/whatsapp'
import { getMensaje, renderMensaje } from '@/lib/mensajes'
import { publicEnv } from '@/lib/env/public'

export async function PATCH(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = createSupabaseServiceClient()

  const { data: pedido } = await supabase
    .from('pedidos')
    .select('estado, cliente_nombre, cliente_telefono, total, metodo_pago')
    .eq('id', id)
    .single()

  if (!pedido) {
    return NextResponse.json({ data: null, error: 'Pedido no encontrado' }, { status: 404 })
  }

  if (pedido.estado !== 'recibido') {
    return NextResponse.json(
      { data: null, error: `Transición inválida desde estado: ${pedido.estado}` },
      { status: 409 }
    )
  }

  const nuevoEstado = pedido.metodo_pago === 'contra_entrega' ? 'pendiente' : 'esperando_pago'
  const now = new Date().toISOString()
  const updatePayload =
    nuevoEstado === 'pendiente'
      ? { estado: nuevoEstado, pendiente_at: now }
      : { estado: nuevoEstado, esperando_pago_at: now }
  const { error } = await supabase.from('pedidos').update(updatePayload).eq('id', id)

  if (error) {
    return NextResponse.json(
      { data: null, error: 'Error al actualizar el pedido' },
      { status: 500 }
    )
  }

  // WhatsApp al cliente con instrucciones de pago — error no bloquea
  try {
    const { data: configRows } = await supabase
      .from('config')
      .select('clave, valor')
      .in('clave', ['numero_pagos', 'whatsapp_soporte'])

    const configMap = Object.fromEntries((configRows ?? []).map((r) => [r.clave, r.valor]))
    const numeroPagos = configMap['numero_pagos'] ?? 'número del local'
    const whatsappSoporte = configMap['whatsapp_soporte'] ?? ''
    const appUrl = publicEnv.NEXT_PUBLIC_APP_URL
    const idCorto = id.slice(0, 8).toUpperCase()
    const total = Number(pedido.total).toFixed(2)

    const clave =
      pedido.metodo_pago === 'contra_entrega' ? 'msg_wa_pago_contra_entrega' : 'msg_wa_pago_digital'
    const template = await getMensaje(clave)
    const mensaje = renderMensaje(template, {
      nombre: pedido.cliente_nombre,
      pedido: idCorto,
      total,
      numero_pagos: numeroPagos,
      soporte: whatsappSoporte,
      link_comprobante: `${appUrl}/pedido/${id}/comprobante`,
    })

    const { error: waError } = await sendWhatsApp(pedido.cliente_telefono, mensaje)
    if (waError) console.error('[confirmar-stock] WhatsApp error:', waError)
  } catch (err) {
    console.error('[confirmar-stock] WhatsApp excepción:', err)
  }

  return NextResponse.json({ data: { id, estado: nuevoEstado }, error: null })
}
