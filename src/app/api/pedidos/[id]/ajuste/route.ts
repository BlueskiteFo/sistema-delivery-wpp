import { NextResponse } from 'next/server'
import { z } from 'zod'
import { createSupabaseServiceClient } from '@/lib/supabase-service'
import { logger } from '@/lib/observability/logger'
import { getProductosByIds } from '@/lib/db/productos'
import { calcularCostoDelivery } from '@/lib/services/delivery'
import { construirItemsValidados } from '@/lib/services/pedidos'

const itemSchema = z.object({
  producto_id: z.string().uuid(),
  nombre_producto: z.string().min(1), // recibido pero IGNORADO — el servidor es la fuente de verdad
  cantidad: z.number().int().positive(),
  precio_unitario: z.number().positive(), // recibido pero IGNORADO — el servidor es la fuente de verdad
})

const bodySchema = z.object({
  items: z.array(itemSchema).min(1, 'Debe haber al menos un producto'),
  cliente_nombre: z
    .string()
    .min(2)
    .trim()
    .transform((v) => v.replace(/\s+/g, ' ')),
  cliente_telefono: z.string().regex(/^\+51\d{9}$/, 'Teléfono debe estar en formato +51XXXXXXXXX'),
  cliente_direccion: z.string().min(5).trim(),
  lat: z.number().gte(-90).lte(90),
  lng: z.number().gte(-180).lte(180),
  // nullish (no optional): la página de ajuste envía notas tal cual viene de la DB
  // (string | null). Con .optional() un pedido sin notas fallaba con 422 silencioso
  // y el cliente quedaba sin poder confirmar (bug detectado en auditoría 2026-07-12).
  notas: z.string().nullish(),
  costo_delivery: z.number().min(0), // recibido pero IGNORADO — el servidor es la fuente de verdad
})

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params

  let raw: unknown
  try {
    raw = await _request.json()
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

  const {
    items,
    cliente_nombre,
    cliente_telefono,
    cliente_direccion,
    lat,
    lng,
    notas,
  } = parsed.data

  const supabase = createSupabaseServiceClient()

  const { data: pedido } = await supabase
    .from('pedidos')
    .select('estado, items_pedido ( producto_id, cantidad, cantidad_disponible )')
    .eq('id', id)
    .single()

  if (!pedido) {
    return NextResponse.json({ data: null, error: 'Pedido no encontrado' }, { status: 404 })
  }

  if (pedido.estado !== 'problema_stock') {
    return NextResponse.json(
      { data: null, error: 'El pedido ya no está pendiente de ajuste' },
      { status: 409 }
    )
  }

  // Techo por producto: la cantidad que el local ya confirmó para este pedido
  // (items_pedido.cantidad_disponible, o la cantidad original si no hubo ajuste).
  // Exime a estos items del bloqueo por activo=false — ver plan stock-parcial-ajuste.
  const topes = new Map<string, number>()
  for (const it of pedido.items_pedido) {
    if (it.producto_id) {
      topes.set(it.producto_id, it.cantidad_disponible ?? it.cantidad)
    }
  }

  // Validar productos y obtener precios desde la DB antes de mutar (ADR-010)
  const { data: productosDb, error: productosError } = await getProductosByIds(
    items.map((i) => i.producto_id)
  )
  if (productosError) {
    logger.error('[ajuste] fetch productos', { error: productosError })
    return NextResponse.json({ data: null, error: 'Error al verificar productos' }, { status: 500 })
  }

  const itemsResult = construirItemsValidados(items, productosDb, topes)
  if (!itemsResult.ok) {
    return NextResponse.json({ data: null, error: itemsResult.error }, { status: 422 })
  }
  const { items: itemsValidados, subtotal } = itemsResult

  // Calcular costo de delivery desde la DB
  const {
    data: deliveryData,
    error: deliveryError,
    mensajeFueraRango,
  } = await calcularCostoDelivery(lat, lng)
  if (deliveryError) {
    logger.error('[ajuste] calcular delivery', { error: deliveryError })
    return NextResponse.json(
      { data: null, error: 'Error al calcular el costo de envío' },
      { status: 500 }
    )
  }
  if (!deliveryData) {
    return NextResponse.json({ data: null, error: mensajeFueraRango }, { status: 422 })
  }

  const costoDelivery = deliveryData.precio
  const total = subtotal + costoDelivery

  // Borrar todos los items anteriores y reemplazar con los validados
  const { error: deleteError } = await supabase.from('items_pedido').delete().eq('pedido_id', id)

  if (deleteError) {
    logger.error('[ajuste] delete items', { error: deleteError.message })
    return NextResponse.json(
      { data: null, error: 'Error al ajustar los productos' },
      { status: 500 }
    )
  }

  const { error: insertError } = await supabase.from('items_pedido').insert(
    itemsValidados.map((item) => ({
      pedido_id: id,
      producto_id: item.producto_id,
      nombre_producto: item.nombre_producto,
      cantidad: item.cantidad,
      precio_unitario: item.precio_unitario,
    }))
  )

  if (insertError) {
    logger.error('[ajuste] insert items', { error: insertError.message })
    return NextResponse.json(
      { data: null, error: 'Error al guardar los productos' },
      { status: 500 }
    )
  }

  const { error: updateError } = await supabase
    .from('pedidos')
    .update({
      estado: 'recibido',
      subtotal,
      total,
      costo_delivery: costoDelivery,
      cliente_nombre,
      cliente_telefono,
      cliente_direccion,
      lat,
      lng,
      notas: notas ?? null,
      mensaje_stock: null,
    })
    .eq('id', id)

  if (updateError) {
    logger.error('[ajuste] update pedido', { error: updateError.message })
    return NextResponse.json({ data: null, error: 'Error al confirmar el ajuste' }, { status: 500 })
  }

  return NextResponse.json({ data: { id, estado: 'recibido' }, error: null })
}
