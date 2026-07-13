'use client'

import { toast } from 'sonner'
import { useCart } from '@/hooks/useCart'
import { Button } from '@/components/ui/button'
import type { Database } from '@/types/database'

type Producto = Database['public']['Tables']['productos']['Row']

interface ProductCardProps {
  producto: Producto
}

export function ProductCard({ producto }: ProductCardProps) {
  const { addItem } = useCart()
  const sinStock = !producto.activo

  return (
    <div
      className={`bg-card flex flex-col overflow-hidden rounded-lg border transition-shadow duration-200 hover:shadow-md ${sinStock ? 'opacity-70' : 'cursor-pointer'}`}
    >
      <div className="bg-muted relative flex aspect-square items-center justify-center">
        {producto.imagen_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={producto.imagen_url}
            alt={producto.nombre}
            className="h-full w-full object-cover"
          />
        ) : (
          <span className="text-muted-foreground/20 text-5xl font-bold select-none">
            {producto.nombre.charAt(0).toUpperCase()}
          </span>
        )}
        {sinStock && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/40">
            <span className="rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-foreground">
              Sin stock
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-1.5 p-3">
        <p className="text-sm leading-snug font-medium">{producto.nombre}</p>
        {producto.descripcion && (
          <p className="text-muted-foreground line-clamp-2 text-xs">{producto.descripcion}</p>
        )}
        <div className="mt-auto flex items-center justify-between pt-2">
          <span className="text-sm font-semibold">S/ {Number(producto.precio).toFixed(2)}</span>
          <Button
            size="sm"
            disabled={sinStock}
            onClick={() => {
              addItem({
                id: producto.id,
                nombre: producto.nombre,
                precio: Number(producto.precio),
                imagen_url: producto.imagen_url,
              })
              toast.success(`${producto.nombre} agregado al carrito`)
            }}
          >
            {sinStock ? 'Sin stock' : 'Agregar'}
          </Button>
        </div>
      </div>
    </div>
  )
}
