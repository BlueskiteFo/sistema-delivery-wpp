'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { toggleProductoActivo } from '@/actions/admin'

type Producto = { id: string; nombre: string }

type Props = {
  productos: Producto[]
}

export function ProductosSinStockBanner({ productos }: Props) {
  const router = useRouter()
  const [loadingId, setLoadingId] = useState<string | null>(null)

  if (productos.length === 0) return null

  async function handleReactivar(id: string) {
    setLoadingId(id)
    await toggleProductoActivo(id, true)
    router.refresh()
    setLoadingId(null)
  }

  return (
    <section className="rounded-xl border border-orange-200 bg-orange-50/50 p-4">
      <h2 className="mb-3 text-sm font-semibold text-orange-800">
        Productos sin stock ({productos.length})
      </h2>
      <ul className="space-y-2">
        {productos.map((p) => (
          <li key={p.id} className="flex items-center justify-between gap-2">
            <span className="text-sm text-orange-900">{p.nombre}</span>
            <button
              type="button"
              className="rounded-md bg-orange-100 px-2.5 py-1 text-xs font-medium text-orange-800 hover:bg-orange-200 disabled:opacity-50"
              onClick={() => handleReactivar(p.id)}
              disabled={loadingId === p.id}
            >
              {loadingId === p.id ? 'Reactivando…' : 'Reactivar'}
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
