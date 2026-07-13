'use client'

import { useState } from 'react'
import { PedidoCard } from '@/components/shared/PedidoCard'
import { ProductosSinStockBanner } from '@/components/shared/ProductosSinStockBanner'
import { usePedidosPolling } from '@/hooks/usePedidosPolling'
import type { PedidoActivo } from '@/hooks/usePedidosPolling'

type ProductoSinStock = { id: string; nombre: string }

type Props = {
  initialData: PedidoActivo[]
  productosSinStock: ProductoSinStock[]
}

type Seccion = {
  estado: string
  titulo: string
  vacio: string
}

const SECCIONES: Seccion[] = [
  { estado: 'recibido', titulo: 'Por confirmar', vacio: 'No hay pedidos nuevos.' },
  { estado: 'esperando_pago', titulo: 'Esperando pago', vacio: 'No hay pedidos esperando pago.' },
  { estado: 'pendiente', titulo: 'En preparación', vacio: 'No hay pedidos en preparación.' },
]

export function PedidosDashboard({ initialData, productosSinStock }: Props) {
  const { pedidos, refresh } = usePedidosPolling(initialData)
  const [ajusteAbierto, setAjusteAbierto] = useState(true)

  const pedidosAjuste = pedidos.filter((p) => p.estado === 'problema_stock')

  return (
    <main className="bg-background min-h-screen p-6">
      <div className="mx-auto max-w-6xl space-y-8">
        <div className="flex items-center justify-between">
          <h1 className="text-foreground text-2xl font-bold">Dashboard — Pedidos activos</h1>
          <div className="flex items-center gap-3">
            <a
              href="/dashboard/historial"
              className="text-muted-foreground text-sm underline-offset-4 hover:underline"
            >
              Historial
            </a>
            <a
              href="/dashboard/admin"
              className="bg-foreground text-background rounded-lg px-3 py-1.5 text-sm font-medium hover:opacity-80"
            >
              Admin
            </a>
          </div>
        </div>

        <ProductosSinStockBanner productos={productosSinStock} />

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
          {SECCIONES.map(({ estado, titulo, vacio }) => {
            const grupo = pedidos.filter((p) => p.estado === estado)
            return (
              <section key={estado} className="space-y-3">
                <div className="flex items-center gap-2">
                  <h2 className="text-foreground font-semibold">{titulo}</h2>
                  {grupo.length > 0 && (
                    <span className="bg-primary text-primary-foreground rounded-full px-2 py-0.5 text-xs font-medium">
                      {grupo.length}
                    </span>
                  )}
                </div>

                {grupo.length === 0 ? (
                  <p className="text-muted-foreground text-sm">{vacio}</p>
                ) : (
                  <ul className="space-y-3">
                    {grupo.map((pedido) => (
                      <li key={pedido.id}>
                        <PedidoCard pedido={pedido} onRefresh={refresh} />
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )
          })}
        </div>

        {pedidosAjuste.length > 0 && (
          <section className="rounded-xl border border-amber-300 bg-amber-50/50 p-4">
            <button
              className="flex w-full items-center justify-between"
              onClick={() => setAjusteAbierto((v) => !v)}
            >
              <div className="flex items-center gap-2">
                <h2 className="font-semibold text-amber-800">Esperando ajuste del cliente</h2>
                <span className="rounded-full bg-amber-400 px-2 py-0.5 text-xs font-medium text-amber-900">
                  {pedidosAjuste.length}
                </span>
              </div>
              <span className="text-sm text-amber-600">{ajusteAbierto ? '▲' : '▼'}</span>
            </button>

            {ajusteAbierto && (
              <ul className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-3">
                {pedidosAjuste.map((pedido) => (
                  <li key={pedido.id}>
                    <PedidoCard pedido={pedido} onRefresh={refresh} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </div>
    </main>
  )
}
