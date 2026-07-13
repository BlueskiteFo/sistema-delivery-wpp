import { NextResponse } from 'next/server'
import { z } from 'zod'
import { createSupabaseServiceClient } from '@/lib/supabase-service'
import { sendWhatsApp } from '@/lib/whatsapp'
import { getMensaje, renderMensaje } from '@/lib/mensajes'

// notificar=true → cancelación del local (dashboard): exige motivo y avisa por WhatsApp.
// Sin body / notificar=false → cancelación del propio cliente (página de ajuste).
const bodySchema = z.object({
  notificar: z.boolean().optional(),
  motivo: z.string().trim().min(3).max(300).optional(),
})

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params

  // Body opcional — si falla o no existe, notificar=false (compatibilidad con cliente sin body)
  let notificar = false
  let motivo: string | null = null
  try {
    const raw = await request.json()
    const parsed = bodySchema.safeParse(raw)
    if (!parsed.success) {
      return NextResponse.json(
        { data: null, error: 'El motivo debe tener entre 3 y 300 caracteres' },
        { status: 422 }
      )
    }
    notificar = parsed.data.notificar === true
    motivo = parsed.data.motivo ?? null
  } catch {
    // sin body — ok
  }

  // El empleado siempre debe indicar un motivo al cancelar (requisito del negocio)
  if (notificar && !motivo) {
    return NextResponse.json(
      { data: null, error: 'Indica el motivo de la cancelación' },
      { status: 422 }
    )
  }

  const supabase = createSupabaseServiceClient()

  const { data: pedido } = await supabase
    .from('pedidos')
    .select('estado, cliente_nombre, cliente_telefono')
    .eq('id', id)
    .single()

  if (!pedido) {
    return NextResponse.json({ data: null, error: 'Pedido no encontrado' }, { status: 404 })
  }

  if (!['recibido', 'esperando_pago', 'problema_stock'].includes(pedido.estado)) {
    return NextResponse.json(
      { data: null, error: `Transición inválida desde estado: ${pedido.estado}` },
      { status: 409 }
    )
  }

  const { error } = await supabase
    .from('pedidos')
    .update({
      estado: 'cancelado',
      cancelado_at: new Date().toISOString(),
      motivo_cancelacion: motivo,
    })
    .eq('id', id)

  if (error) {
    return NextResponse.json(
      { data: null, error: 'Error al actualizar el pedido' },
      { status: 500 }
    )
  }

  if (notificar) {
    const template = await getMensaje('msg_wa_cancelado')
    let msgCliente = renderMensaje(template, {
      nombre: pedido.cliente_nombre,
      pedido: id.slice(0, 8).toUpperCase(),
      motivo: motivo ?? '',
    })
    // Plantillas guardadas antes de existir {motivo}: anexar el motivo igual
    if (motivo && !template.includes('{motivo}')) {
      msgCliente += `\n\nMotivo: ${motivo}`
    }
    const { error: waError } = await sendWhatsApp(pedido.cliente_telefono, msgCliente)
    // Error de WhatsApp no es fatal — el pedido ya quedó cancelado
    if (waError) console.error('[cancelar] WhatsApp:', waError)
  }

  return NextResponse.json({ data: { id, estado: 'cancelado' }, error: null })
}
