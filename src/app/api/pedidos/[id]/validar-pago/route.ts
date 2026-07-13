import { NextResponse } from 'next/server'
import { createSupabaseServiceClient } from '@/lib/supabase-service'
import { sendWhatsApp } from '@/lib/whatsapp'
import { getMensaje, renderMensaje } from '@/lib/mensajes'

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = createSupabaseServiceClient()

  const body = (await request.json().catch(() => ({}))) as { metodo?: 'online' | 'contra_entrega' }

  const { data: pedido } = await supabase
    .from('pedidos')
    .select('estado, cliente_nombre, cliente_telefono')
    .eq('id', id)
    .single()

  if (!pedido) {
    return NextResponse.json({ data: null, error: 'Pedido no encontrado' }, { status: 404 })
  }

  if (pedido.estado !== 'esperando_pago') {
    return NextResponse.json(
      { data: null, error: `Transición inválida desde estado: ${pedido.estado}` },
      { status: 409 }
    )
  }

  const metodo_pago = body.metodo === 'contra_entrega' ? 'contra_entrega' : 'online'
  const { error } = await supabase
    .from('pedidos')
    .update({ estado: 'pendiente', metodo_pago, pendiente_at: new Date().toISOString() })
    .eq('id', id)

  if (error) {
    return NextResponse.json(
      { data: null, error: 'Error al actualizar el pedido' },
      { status: 500 }
    )
  }

  // WhatsApp al cliente confirmando que el pedido va en camino — error no bloquea
  try {
    const idCorto = id.slice(0, 8).toUpperCase()
    const clave =
      body.metodo === 'contra_entrega'
        ? 'msg_wa_en_camino_contra_entrega'
        : 'msg_wa_en_camino_digital'
    const template = await getMensaje(clave)
    const mensaje = renderMensaje(template, { nombre: pedido.cliente_nombre, pedido: idCorto })

    const { error: waError } = await sendWhatsApp(pedido.cliente_telefono, mensaje)
    if (waError) console.error('[validar-pago] WhatsApp error:', waError)
  } catch (err) {
    console.error('[validar-pago] WhatsApp excepción:', err)
  }

  return NextResponse.json({ data: { id, estado: 'pendiente' }, error: null })
}
