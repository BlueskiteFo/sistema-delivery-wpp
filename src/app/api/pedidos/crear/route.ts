import { NextResponse } from 'next/server'
import { z } from 'zod'
import { createSupabaseServiceClient } from '@/lib/supabase-service'
import { verifyWaSession } from '@/lib/wa-session'
import { WA_SESSION_COOKIE } from '@/lib/constants'
import { logger } from '@/lib/observability/logger'
import { getProductosByIds } from '@/lib/db/productos'
import { upsertDireccionDefault } from '@/lib/db/direcciones'
import { calcularCostoDelivery } from '@/lib/services/delivery'
import { construirItemsValidados, verificarRateLimitPedido } from '@/lib/services/pedidos'

const itemSchema = z.object({
  producto_id: z.string().uuid(),
  nombre: z.string().min(1), // recibido pero IGNORADO — el servidor es la fuente de verdad
  precio: z.number().positive(), // recibido pero IGNORADO — el servidor es la fuente de verdad
  cantidad: z.number().int().positive(),
})

const bodySchema = z.object({
  nombre: z
    .string()
    .min(2)
    .trim()
    .transform((v) => v.replace(/\s+/g, ' ')),
  // recibido pero IGNORADO — el teléfono del pedido sale de la sesión WA verificada (ADR-035)
  telefono: z.string().regex(/^\+51\d{9}$/, 'Teléfono debe estar en formato +51XXXXXXXXX'),
  direccion: z.string().min(5).trim(),
  lat: z.number().gte(-90).lte(90),
  lng: z.number().gte(-180).lte(180),
  notas: z.string().optional(),
  metodo_pago: z.enum(['contra_entrega', 'online']),
  costo_delivery: z.number().nonnegative(), // recibido pero IGNORADO — el servidor es la fuente de verdad
  items: z.array(itemSchema).min(1),
  // Clave de idempotencia: única por intento de compra. Si el pedido se creó pero la
  // respuesta no llegó al navegador, el reintento devuelve el pedido existente en vez
  // de duplicarlo (bug real detectado en auditoría E2E 2026-07-12).
  idempotency_key: z.string().uuid().optional(),
})

export async function POST(request: Request) {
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

  const data = parsed.data

  // Teléfono verificado (ADR-035): SIEMPRE el de la sesión WA — emitida por el bot
  // o por el OTP del checkout. Nunca el del body: sin esto, cualquiera podría crear
  // pedidos a nombre del teléfono de otra persona.
  const cookieHeader = request.headers.get('cookie') ?? ''
  const sessionMatch = cookieHeader.match(new RegExp(`(?:^|;\\s*)${WA_SESSION_COOKIE}=([^;]*)`))
  const sessionToken = sessionMatch?.[1]
  const waPayload = sessionToken ? await verifyWaSession(decodeURIComponent(sessionToken)) : null
  if (!waPayload) {
    return NextResponse.json(
      { data: null, error: 'Verifica tu teléfono para hacer tu pedido' },
      { status: 401 }
    )
  }
  const telefonoVerificado = waPayload.phone
  const clienteId = waPayload.cliente_id ?? null

  const supabase = createSupabaseServiceClient()

  // Idempotencia: si esta clave ya creó un pedido (reintento tras fallo de red),
  // devolver el existente. Va ANTES del rate limit para que el reintento no choque
  // con el cooldown de 30s.
  if (data.idempotency_key) {
    const { data: existente } = await supabase
      .from('pedidos')
      .select('id')
      .eq('idempotency_key', data.idempotency_key)
      .eq('cliente_telefono', telefonoVerificado)
      .maybeSingle()
    if (existente) {
      return NextResponse.json({ data: { pedido_id: existente.id }, error: null }, { status: 200 })
    }
  }

  // Rate limiting: máx 1 pedido por 30s / 5 por 10 min / 20 por día
  const { ok: rlOk, error: rlError } = await verificarRateLimitPedido(telefonoVerificado)
  if (!rlOk) {
    return NextResponse.json({ data: null, error: rlError }, { status: 429 })
  }

  // Validar productos y obtener precios desde la DB (ADR-010)
  const { data: productosDb, error: productosError } = await getProductosByIds(
    data.items.map((i) => i.producto_id)
  )
  if (productosError) {
    logger.error('[pedidos/crear] fetch productos', { error: productosError })
    return NextResponse.json({ data: null, error: 'Error al verificar productos' }, { status: 500 })
  }

  const itemsResult = construirItemsValidados(data.items, productosDb)
  if (!itemsResult.ok) {
    return NextResponse.json({ data: null, error: itemsResult.error }, { status: 422 })
  }
  const { items: itemsValidados, subtotal } = itemsResult

  // Calcular costo de delivery desde la DB
  const {
    data: deliveryData,
    error: deliveryError,
    mensajeFueraRango,
  } = await calcularCostoDelivery(data.lat, data.lng)
  if (deliveryError) {
    logger.error('[pedidos/crear] calcular delivery', { error: deliveryError })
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

  const { data: pedido, error: pedidoError } = await supabase
    .from('pedidos')
    .insert({
      cliente_nombre: data.nombre,
      cliente_telefono: telefonoVerificado,
      cliente_direccion: data.direccion,
      lat: data.lat,
      lng: data.lng,
      notas: data.notas,
      metodo_pago: data.metodo_pago,
      subtotal,
      costo_delivery: costoDelivery,
      total,
      estado: 'recibido',
      cliente_id: clienteId,
      idempotency_key: data.idempotency_key ?? null,
    })
    .select('id')
    .single()

  if (pedidoError || !pedido) {
    // 23505 = unique_violation: otra request con la misma clave ganó la carrera —
    // devolver el pedido que esa request creó.
    if (pedidoError?.code === '23505' && data.idempotency_key) {
      const { data: existente } = await supabase
        .from('pedidos')
        .select('id')
        .eq('idempotency_key', data.idempotency_key)
        .maybeSingle()
      if (existente) {
        return NextResponse.json(
          { data: { pedido_id: existente.id }, error: null },
          { status: 200 }
        )
      }
    }
    logger.error('[pedidos/crear] insert pedido', { error: pedidoError?.message })
    return NextResponse.json({ data: null, error: 'Error al crear el pedido' }, { status: 500 })
  }

  const { error: itemsError } = await supabase.from('items_pedido').insert(
    itemsValidados.map((i) => ({
      pedido_id: pedido.id,
      producto_id: i.producto_id,
      nombre_producto: i.nombre_producto,
      precio_unitario: i.precio_unitario,
      cantidad: i.cantidad,
    }))
  )

  if (itemsError) {
    logger.error('[pedidos/crear] insert items', { error: itemsError.message })
    return NextResponse.json(
      { data: null, error: 'Error al guardar los productos del pedido' },
      { status: 500 }
    )
  }

  // Cliente registrado: recordar la dirección de este pedido como default para el
  // próximo prefill del checkout. No bloquea el pedido si falla.
  if (clienteId) {
    const { error: dirError } = await upsertDireccionDefault(clienteId, {
      direccion: data.direccion,
      lat: data.lat,
      lng: data.lng,
    })
    if (dirError) {
      logger.warn('[pedidos/crear] no se pudo actualizar direccion default', {
        clienteId,
        error: dirError,
      })
    }
  }

  return NextResponse.json({ data: { pedido_id: pedido.id }, error: null }, { status: 201 })
}
