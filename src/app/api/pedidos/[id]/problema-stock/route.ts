import { NextResponse } from 'next/server'
import { z } from 'zod'
import { createSupabaseServiceClient } from '@/lib/supabase-service'
import { sendWhatsApp } from '@/lib/whatsapp'
import { signWaSession } from '@/lib/wa-session'
import { getMensaje, renderMensaje } from '@/lib/mensajes'
import { publicEnv } from '@/lib/env/public'

const bodySchema = z.object({
  cantidades: z
    .array(
      z.object({
        item_id: z.string().uuid(),
        cantidad_disponible: z.number().int().min(0),
      })
    )
    .min(1),
  items_desactivar: z.array(z.string().uuid()),
  mensaje: z.string().min(5),
})

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params

  let raw: unknown
  try {
    raw = await request.json()
  } catch {
    return NextResponse.json({ data: null, error: 'Body inválido' }, { status: 400 })
  }

  const parsed = bodySchema.safeParse(raw)
  if (!parsed.success) {
    return NextResponse.json(
      { data: null, error: parsed.error.issues[0]?.message ?? 'Datos inválidos' },
      { status: 422 }
    )
  }

  const { cantidades, items_desactivar, mensaje } = parsed.data
  const supabase = createSupabaseServiceClient()

  const { data: pedido } = await supabase
    .from('pedidos')
    .select('estado, cliente_nombre, cliente_telefono')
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

  // Cargar items del pedido para validar pertenencia y calcular valores
  const { data: itemsPedido } = await supabase
    .from('items_pedido')
    .select('id, cantidad')
    .eq('pedido_id', id)

  if (!itemsPedido) {
    return NextResponse.json({ data: null, error: 'Error al leer los items del pedido' }, { status: 500 })
  }

  const itemsMap = new Map(itemsPedido.map((i) => [i.id, i.cantidad]))

  // Validar que todos los item_id pertenezcan al pedido
  for (const c of cantidades) {
    if (!itemsMap.has(c.item_id)) {
      return NextResponse.json(
        { data: null, error: `Item ${c.item_id} no pertenece al pedido` },
        { status: 422 }
      )
    }
  }

  // Validar que haya al menos un faltante (algún item con cantidad_disponible < cantidad)
  const hayFaltante = cantidades.some((c) => {
    const cantidadOriginal = itemsMap.get(c.item_id) ?? 0
    return c.cantidad_disponible < cantidadOriginal
  })

  if (!hayFaltante) {
    return NextResponse.json(
      { data: null, error: 'No hay ningún faltante — usá "Confirmar stock" en su lugar' },
      { status: 422 }
    )
  }

  // Actualizar cantidad_disponible por línea
  // null si no hay ajuste (cantidad_disponible === cantidad original), si no el número recibido
  for (const c of cantidades) {
    const cantidadOriginal = itemsMap.get(c.item_id)!
    const valor = c.cantidad_disponible === cantidadOriginal ? null : c.cantidad_disponible
    const { error: itemError } = await supabase
      .from('items_pedido')
      .update({ cantidad_disponible: valor })
      .eq('id', c.item_id)
      .eq('pedido_id', id)
    if (itemError) {
      console.error('[problema-stock] update item:', itemError)
      return NextResponse.json(
        { data: null, error: 'Error al actualizar los items' },
        { status: 500 }
      )
    }
  }

  const { error: updateError } = await supabase
    .from('pedidos')
    .update({
      estado: 'problema_stock',
      mensaje_stock: mensaje,
      problema_stock_at: new Date().toISOString(),
    })
    .eq('id', id)

  if (updateError) {
    console.error('[problema-stock] update pedido:', updateError)
    return NextResponse.json(
      { data: null, error: 'Error al actualizar el pedido' },
      { status: 500 }
    )
  }

  if (items_desactivar.length > 0) {
    const { error: deactivateError } = await supabase
      .from('productos')
      .update({ activo: false })
      .in('id', items_desactivar)
    if (deactivateError) console.error('[problema-stock] deactivate products:', deactivateError)
  }

  // Siempre enviar WhatsApp con link de ajuste (incluso cuando todos en 0 — Caso D)
  const appUrl = publicEnv.NEXT_PUBLIC_APP_URL
  const token = await signWaSession(pedido.cliente_telefono)
  const ajusteLink = `${appUrl}/ajuste/${id}?t=${token}`
  const template = await getMensaje('msg_wa_ajuste')
  const msgCliente = renderMensaje(template, {
    nombre: pedido.cliente_nombre,
    mensaje,
    link: ajusteLink,
  })

  const { error: waError } = await sendWhatsApp(pedido.cliente_telefono, msgCliente)
  if (waError) console.error('[problema-stock] WhatsApp:', waError)

  return NextResponse.json({ data: { id, estado: 'problema_stock' }, error: null })
}
