'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import { useCart } from '@/hooks/useCart'
import { Button } from '@/components/ui/button'
import { TIENDA_PATH, CHECKOUT_PATH } from '@/lib/constants'

export default function CarritoPage() {
  const { items, removeItem, updateCantidad, total } = useCart()
  const [mounted, setMounted] = useState(false)

  // Guard de hidratación SSR — patrón del original, portado fiel
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setMounted(true), [])

  if (!mounted) {
    return (
      <div className="flex flex-col gap-3 py-8">
        {[1, 2, 3].map((i) => (
          <div key={i} className="bg-muted h-16 animate-pulse rounded-lg" />
        ))}
      </div>
    )
  }

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center gap-4 py-20 text-center">
        <p className="text-muted-foreground">Tu carrito está vacío.</p>
        <Button asChild variant="outline">
          <Link href={TIENDA_PATH}>Ver productos</Link>
        </Button>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-xl font-semibold">Tu pedido</h1>

      <div className="flex flex-col gap-2">
        {items.map((item) => (
          <div key={item.id} className="flex items-center gap-3 rounded-lg border p-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{item.nombre}</p>
              <p className="text-muted-foreground text-xs">S/ {item.precio.toFixed(2)} c/u</p>
            </div>

            <div className="flex items-center gap-1">
              <button
                aria-label="Reducir cantidad"
                onClick={() => updateCantidad(item.id, item.cantidad - 1)}
                className="hover:bg-muted flex h-7 w-7 items-center justify-center rounded border text-sm"
              >
                −
              </button>
              <span className="w-6 text-center text-sm">{item.cantidad}</span>
              <button
                aria-label="Aumentar cantidad"
                disabled={item.maxCantidad !== undefined && item.cantidad >= item.maxCantidad}
                onClick={() => updateCantidad(item.id, item.cantidad + 1)}
                className="hover:bg-muted flex h-7 w-7 items-center justify-center rounded border text-sm disabled:cursor-not-allowed disabled:opacity-40"
              >
                +
              </button>
            </div>

            <p className="w-16 text-right text-sm font-medium">
              S/ {(item.precio * item.cantidad).toFixed(2)}
            </p>

            <button
              aria-label={`Eliminar ${item.nombre}`}
              onClick={() => removeItem(item.id)}
              className="text-muted-foreground hover:text-destructive"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>

      <div className="flex justify-between border-t pt-4 text-base font-semibold">
        <span>Total</span>
        <span>S/ {total.toFixed(2)}</span>
      </div>

      <Button asChild className="w-full">
        <Link href={CHECKOUT_PATH}>Continuar al checkout</Link>
      </Button>
    </div>
  )
}
