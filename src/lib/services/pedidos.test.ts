import { vi, describe, it, expect, beforeEach } from 'vitest'

vi.mock('server-only', () => ({}))
vi.mock('@/lib/db/pedidos', () => ({
  contarPedidosRecientes: vi.fn(),
}))

import { construirItemsValidados, verificarRateLimitPedido } from './pedidos'
import { contarPedidosRecientes } from '@/lib/db/pedidos'
import type { ProductoResumen } from '@/lib/db/productos'

const productosBase: ProductoResumen[] = [
  { id: 'prod-1', nombre: 'Torta de Chocolate', precio: 35, activo: true },
  { id: 'prod-2', nombre: 'Cheesecake', precio: 25, activo: true },
  { id: 'prod-inactivo', nombre: 'Flan (sin stock)', precio: 10, activo: false },
]

describe('construirItemsValidados', () => {
  it('usa el precio de la DB, no el del cliente', () => {
    const result = construirItemsValidados(
      [{ producto_id: 'prod-1', cantidad: 1 }],
      productosBase
    )
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.items[0].precio_unitario).toBe(35)
    }
  })

  it('rechaza producto_id inexistente', () => {
    const result = construirItemsValidados(
      [{ producto_id: 'no-existe', cantidad: 1 }],
      productosBase
    )
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error).toMatch(/no están disponibles/)
  })

  it('rechaza producto con activo === false', () => {
    const result = construirItemsValidados(
      [{ producto_id: 'prod-inactivo', cantidad: 1 }],
      productosBase
    )
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error).toMatch(/no está disponible/)
  })

  it('calcula subtotal correcto con múltiples items y cantidades', () => {
    // prod-1 × 2 = 70, prod-2 × 3 = 75 → total 145
    const result = construirItemsValidados(
      [
        { producto_id: 'prod-1', cantidad: 2 },
        { producto_id: 'prod-2', cantidad: 3 },
      ],
      productosBase
    )
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.subtotal).toBe(145)
  })

  it('exime del bloqueo por activo a un item con techo (stock parcial en ajuste)', () => {
    const topes = new Map([['prod-inactivo', 1]])
    const result = construirItemsValidados(
      [{ producto_id: 'prod-inactivo', cantidad: 1 }],
      productosBase,
      topes
    )
    expect(result.ok).toBe(true)
  })

  it('rechaza si la cantidad supera el techo confirmado', () => {
    const topes = new Map([['prod-inactivo', 1]])
    const result = construirItemsValidados(
      [{ producto_id: 'prod-inactivo', cantidad: 2 }],
      productosBase,
      topes
    )
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error).toMatch(/Solo quedan/)
  })

  it('sin techo, sigue rechazando producto con activo === false (regresión)', () => {
    const result = construirItemsValidados(
      [{ producto_id: 'prod-inactivo', cantidad: 1 }],
      productosBase,
      new Map()
    )
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error).toMatch(/no está disponible/)
  })

  it('sin pasar topesPorProducto, comportamiento idéntico al actual', () => {
    const result = construirItemsValidados(
      [{ producto_id: 'prod-inactivo', cantidad: 1 }],
      productosBase
    )
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error).toMatch(/no está disponible/)
  })
})

describe('verificarRateLimitPedido', () => {
  beforeEach(() => {
    vi.mocked(contarPedidosRecientes).mockReset()
  })

  it('permite el pedido cuando no hay pedidos recientes', async () => {
    vi.mocked(contarPedidosRecientes)
      .mockResolvedValueOnce({ data: 0, error: null })
      .mockResolvedValueOnce({ data: 0, error: null })
      .mockResolvedValueOnce({ data: 0, error: null })

    const result = await verificarRateLimitPedido('+51999000001')
    expect(result.ok).toBe(true)
    expect(result.error).toBeNull()
  })

  it('rechaza si hay un pedido en el cooldown de 30 s', async () => {
    vi.mocked(contarPedidosRecientes)
      .mockResolvedValueOnce({ data: 1, error: null }) // cooldown hit
      .mockResolvedValueOnce({ data: 1, error: null })
      .mockResolvedValueOnce({ data: 1, error: null })

    const result = await verificarRateLimitPedido('+51999000001')
    expect(result.ok).toBe(false)
    expect(result.error).toMatch(/esperar/)
  })

  it('rechaza si hay 5 o más pedidos en los últimos 10 min', async () => {
    vi.mocked(contarPedidosRecientes)
      .mockResolvedValueOnce({ data: 0, error: null }) // cooldown OK
      .mockResolvedValueOnce({ data: 5, error: null }) // 10 min hit
      .mockResolvedValueOnce({ data: 5, error: null })

    const result = await verificarRateLimitPedido('+51999000001')
    expect(result.ok).toBe(false)
    expect(result.error).toMatch(/poco tiempo/)
  })

  it('rechaza si hay 20 o más pedidos en el día', async () => {
    vi.mocked(contarPedidosRecientes)
      .mockResolvedValueOnce({ data: 0, error: null }) // cooldown OK
      .mockResolvedValueOnce({ data: 4, error: null }) // 10 min OK
      .mockResolvedValueOnce({ data: 20, error: null }) // día hit

    const result = await verificarRateLimitPedido('+51999000001')
    expect(result.ok).toBe(false)
    expect(result.error).toMatch(/límite/)
  })
})
