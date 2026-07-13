'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

export type ItemPedido = {
  id: string
  producto_id: string | null
  nombre_producto: string
  cantidad: number
  precio_unitario: number
  cantidad_disponible: number | null
}

export type PedidoActivo = {
  id: string
  cliente_nombre: string
  cliente_telefono: string
  cliente_direccion: string
  subtotal: number
  costo_delivery: number
  total: number
  metodo_pago: string
  estado: string
  notas: string | null
  created_at: string | null
  mensaje_stock: string | null
  comprobante_url: string | null
  items_pedido: ItemPedido[]
}

const POLL_INTERVAL = 5000

// Refresca los pedidos del dashboard por polling cada 5s (fetch a /api/dashboard/pedidos).
// No usa Supabase Realtime: para el volumen de un solo local, el polling es más simple y robusto.
export function usePedidosPolling(initialData: PedidoActivo[]) {
  const [pedidos, setPedidos] = useState<PedidoActivo[]>(initialData)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const refresh = useCallback(async () => {
    const res = await fetch('/api/dashboard/pedidos')
    if (!res.ok) return
    const json = (await res.json()) as { data: PedidoActivo[] | null; error: string | null }
    if (json.data) setPedidos(json.data)
  }, [])

  useEffect(() => {
    intervalRef.current = setInterval(refresh, POLL_INTERVAL)
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current)
    }
  }, [refresh])

  return { pedidos, refresh }
}
