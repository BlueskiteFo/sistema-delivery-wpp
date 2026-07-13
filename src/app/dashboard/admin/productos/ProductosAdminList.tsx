'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { toggleProductoActivo, retirarProducto } from '@/actions/admin'

type Producto = {
  id: string
  nombre: string
  descripcion: string | null
  precio: number
  activo: boolean | null
  visible: boolean
  imagen_url: string | null
  categoria_id: string | null
  categorias: { nombre: string } | null
}

export function ProductosAdminList({ productos }: { productos: Producto[] }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [confirmingId, setConfirmingId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  function handleToggle(id: string, currentActivo: boolean | null) {
    setError(null)
    startTransition(async () => {
      const result = await toggleProductoActivo(id, !(currentActivo ?? false))
      if (result.error) setError(result.error)
      else router.refresh()
    })
  }

  function handleRetirar(id: string) {
    setError(null)
    startTransition(async () => {
      const result = await retirarProducto(id)
      if (result.error) setError(result.error)
      else {
        setConfirmingId(null)
        router.refresh()
      }
    })
  }

  const visibles = productos.filter((p) => p.visible)
  const retirados = productos.filter((p) => !p.visible)

  return (
    <div className="space-y-6">
      {error && <p className="text-destructive text-sm">{error}</p>}

      {visibles.length === 0 && retirados.length === 0 && (
        <p className="text-muted-foreground">Aún no hay productos.</p>
      )}

      {visibles.length > 0 && (
        <ul className={`space-y-3 transition-opacity ${isPending ? 'opacity-60' : ''}`}>
          {visibles.map((producto) => (
            <li
              key={producto.id}
              className="bg-card border-border space-y-3 rounded-xl border p-4 shadow-sm"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-card-foreground truncate font-semibold">{producto.nombre}</p>
                  {producto.categorias && (
                    <p className="text-muted-foreground text-xs">{producto.categorias.nombre}</p>
                  )}
                  {producto.descripcion && (
                    <p className="text-muted-foreground mt-1 line-clamp-1 text-sm">
                      {producto.descripcion}
                    </p>
                  )}
                </div>
                <span className="text-card-foreground shrink-0 font-semibold">
                  S/ {producto.precio.toFixed(2)}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => handleToggle(producto.id, producto.activo)}
                  disabled={isPending}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                    producto.activo
                      ? 'bg-green-100 text-green-700 hover:bg-green-200'
                      : 'bg-muted text-muted-foreground hover:bg-muted/70'
                  }`}
                >
                  {producto.activo ? 'Disponible' : 'Sin stock'}
                </button>

                <Link
                  href={`/dashboard/admin/productos/${producto.id}`}
                  className="text-muted-foreground hover:text-foreground rounded px-2 py-1 text-xs underline-offset-4 hover:underline"
                >
                  Editar
                </Link>

                {confirmingId === producto.id ? (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleRetirar(producto.id)}
                      disabled={isPending}
                      className="rounded px-2 py-1 text-xs font-medium text-red-600 hover:text-red-700"
                    >
                      Sí, retirar
                    </button>
                    <button
                      onClick={() => setConfirmingId(null)}
                      className="text-muted-foreground hover:text-foreground rounded px-2 py-1 text-xs"
                    >
                      Cancelar
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setConfirmingId(producto.id)}
                    disabled={isPending}
                    className="text-muted-foreground rounded px-2 py-1 text-xs hover:text-red-600"
                  >
                    Retirar
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {retirados.length > 0 && (
        <details>
          <summary className="text-muted-foreground cursor-pointer text-sm select-none">
            {retirados.length} producto(s) retirado(s) del catálogo
          </summary>
          <ul className="mt-3 space-y-2 opacity-50">
            {retirados.map((producto) => (
              <li
                key={producto.id}
                className="bg-card border-border rounded-xl border p-3 shadow-sm"
              >
                <p className="text-card-foreground text-sm line-through">{producto.nombre}</p>
                <p className="text-muted-foreground text-xs">S/ {producto.precio.toFixed(2)}</p>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  )
}
