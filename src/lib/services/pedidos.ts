import 'server-only'
import type { ProductoResumen } from '@/lib/db/productos'
import { contarPedidosRecientes } from '@/lib/db/pedidos'

// ─── Rate limiting ─────────────────────────────────────────────────────────────
const COOLDOWN_S = 30
const MAX_POR_10MIN = 5
const MAX_POR_DIA = 20

// ─── Items validados ───────────────────────────────────────────────────────────

type ItemInput = {
  producto_id: string
  cantidad: number
}

export type ItemValidado = {
  producto_id: string
  nombre_producto: string
  precio_unitario: number
  cantidad: number
}

type ItemsOk = { ok: true; items: ItemValidado[]; subtotal: number }
type ItemsErr = { ok: false; error: string }

/**
 * Valida los items del pedido contra la DB y construye snapshots de precio.
 * Pura (recibe productosDb como argumento) para ser testeable sin DB.
 */
export function construirItemsValidados(
  itemsInput: ItemInput[],
  productosDb: ProductoResumen[],
  topesPorProducto?: Map<string, number> // producto_id → cantidad máxima confirmada (ajuste de stock parcial)
): ItemsOk | ItemsErr {
  const productosMap = new Map(productosDb.map((p) => [p.id, p]))

  for (const item of itemsInput) {
    const producto = productosMap.get(item.producto_id)
    if (!producto) {
      return { ok: false, error: 'Uno o más productos no están disponibles' }
    }
    const tope = topesPorProducto?.get(item.producto_id)
    const esItemDelPedido = tope !== undefined

    // Items que ya son parte del pedido ajustado: el local ya confirmó disponibilidad,
    // no se bloquean por activo=false. Productos nuevos sí requieren activo.
    if (!esItemDelPedido && !producto.activo) {
      return { ok: false, error: `"${producto.nombre}" no está disponible en este momento` }
    }
    // Techo: el cliente solo puede reducir la cantidad confirmada, nunca superarla.
    if (esItemDelPedido && item.cantidad > tope) {
      return { ok: false, error: `Solo quedan ${tope} de "${producto.nombre}"` }
    }
  }

  const items = itemsInput.map((item) => {
    const producto = productosMap.get(item.producto_id)!
    return {
      producto_id: item.producto_id,
      nombre_producto: producto.nombre,
      precio_unitario: Number(producto.precio),
      cantidad: item.cantidad,
    }
  })

  const subtotal = items.reduce((acc, i) => acc + i.precio_unitario * i.cantidad, 0)
  return { ok: true, items, subtotal }
}

// ─── Rate limiting ─────────────────────────────────────────────────────────────

/**
 * Verifica que el teléfono no haya excedido el límite de pedidos.
 * Cuenta antes de insertar (no insert-first): para pedidos reales no queremos
 * insertar y luego borrar como hace el OTP.
 */
export async function verificarRateLimitPedido(
  telefono: string
): Promise<{ ok: boolean; error: string | null }> {
  const ahora = new Date()

  const [resCooldown, res10min, resDia] = await Promise.all([
    contarPedidosRecientes(telefono, new Date(ahora.getTime() - COOLDOWN_S * 1000)),
    contarPedidosRecientes(telefono, new Date(ahora.getTime() - 10 * 60 * 1000)),
    contarPedidosRecientes(telefono, new Date(ahora.getTime() - 24 * 60 * 60 * 1000)),
  ])

  if (resCooldown.data >= 1) {
    return { ok: false, error: 'Debes esperar un momento antes de enviar otro pedido.' }
  }
  if (res10min.data >= MAX_POR_10MIN) {
    return { ok: false, error: 'Demasiados pedidos en poco tiempo. Intenta en unos minutos.' }
  }
  if (resDia.data >= MAX_POR_DIA) {
    return { ok: false, error: 'Has superado el límite de pedidos por hoy.' }
  }

  return { ok: true, error: null }
}
