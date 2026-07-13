'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { CART_STORAGE_KEY, AJUSTE_STORAGE_KEY, TIENDA_PATH, CONFIRMACION_PATH } from '@/lib/constants'

type Item = {
  id: string
  producto_id: string | null
  nombre_producto: string
  cantidad: number
  precio_unitario: number
  cantidad_disponible: number | null
}

type Props = {
  pedidoId: string
  clienteNombre: string
  clienteTelefono: string
  clienteDireccion: string
  lat: number | null
  lng: number | null
  notas: string | null
  mensajeStock: string | null
  costoDelivery: number
  itemsDisponibles: Item[]
  itemsNoDisponibles: Item[]
}

type Estado = 'pendiente' | 'confirmado' | 'cancelado'

export function AjustePedido({
  pedidoId,
  clienteNombre,
  clienteTelefono,
  clienteDireccion,
  lat,
  lng,
  notas,
  mensajeStock,
  costoDelivery,
  itemsDisponibles,
  itemsNoDisponibles,
}: Props) {
  const [estado, setEstado] = useState<Estado>('pendiente')
  const [loading, setLoading] = useState(false)

  function handleAgregarOtros() {
    const cartItems = itemsDisponibles
      .filter((item) => item.producto_id)
      .map((item) => ({
        id: item.producto_id!,
        nombre: item.nombre_producto,
        precio: item.precio_unitario,
        cantidad: item.cantidad_disponible ?? item.cantidad,
        imagen_url: null,
        maxCantidad: item.cantidad_disponible ?? item.cantidad,
      }))

    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cartItems))
      localStorage.setItem(
        AJUSTE_STORAGE_KEY,
        JSON.stringify({
          pedido_id: pedidoId,
          cliente_nombre: clienteNombre,
          cliente_telefono: clienteTelefono,
          cliente_direccion: clienteDireccion,
          lat,
          lng,
          notas,
          costo_delivery: costoDelivery,
        })
      )
    } catch {
      // localStorage no disponible — continuar de todas formas
    }

    // Hard navigation — necesario para que CartProvider se monte fresco y lea localStorage.
    window.location.href = TIENDA_PATH
  }

  async function handleContinuar() {
    setLoading(true)
    const items = itemsDisponibles
      .filter((item) => item.producto_id)
      .map((item) => ({
        producto_id: item.producto_id!,
        nombre_producto: item.nombre_producto,
        cantidad: item.cantidad_disponible ?? item.cantidad,
        precio_unitario: item.precio_unitario,
      }))

    try {
      const res = await fetch(`/api/pedidos/${pedidoId}/ajuste`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items,
          cliente_nombre: clienteNombre,
          cliente_telefono: clienteTelefono,
          cliente_direccion: clienteDireccion,
          lat,
          lng,
          notas,
          costo_delivery: costoDelivery,
        }),
      })

      if (res.ok) {
        window.location.href = `${CONFIRMACION_PATH}?id=${pedidoId}`
        return
      }
      const json = (await res.json()) as { error?: string }
      toast.error(
        res.status === 409
          ? 'Este pedido ya no está pendiente de ajuste.'
          : (json.error ?? 'No se pudo confirmar el ajuste. Intenta de nuevo.')
      )
    } catch {
      toast.error('Error de conexión. Intenta de nuevo.')
    }
    setLoading(false)
  }

  async function handleCancelar() {
    setLoading(true)
    try {
      const res = await fetch(`/api/pedidos/${pedidoId}/cancelar`, { method: 'PATCH' })
      if (res.ok) {
        setEstado('cancelado')
      } else {
        toast.error('No se pudo cancelar el pedido. Intenta de nuevo.')
      }
    } catch {
      toast.error('Error de conexión. Intenta de nuevo.')
    }
    setLoading(false)
  }

  if (estado === 'cancelado') {
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <div className="max-w-sm space-y-3 text-center">
          <div className="text-4xl">❌</div>
          <h1 className="text-xl font-semibold">Pedido cancelado</h1>
          <p className="text-muted-foreground text-sm">
            Tu pedido ha sido cancelado. Si tienes dudas, escríbenos directamente por WhatsApp.
          </p>
        </div>
      </div>
    )
  }

  const hayDisponibles = itemsDisponibles.length > 0
  const subtotalDisponible = itemsDisponibles.reduce(
    (acc, item) => acc + item.precio_unitario * (item.cantidad_disponible ?? item.cantidad),
    0
  )

  return (
    <div className="mx-auto flex max-w-md flex-col gap-6 px-4 py-8 pb-16">
      <div className="text-center">
        <h1 className="text-xl font-semibold">Ajusta tu pedido</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          {hayDisponibles
            ? 'Algunos productos no están disponibles hoy. Puedes continuar con lo que hay, agregar otros o cancelar.'
            : 'No tenemos disponibles los productos que pediste. Puedes ver el catálogo para pedir otros, o cancelar.'}
        </p>
      </div>

      {mensajeStock && (
        <div className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <p className="font-medium">Mensaje del local:</p>
          <p className="mt-0.5 italic">{mensajeStock}</p>
        </div>
      )}

      {itemsDisponibles.length > 0 && (
        <div className="flex flex-col gap-2 rounded-lg border p-4">
          <p className="text-muted-foreground mb-1 text-xs font-semibold tracking-wider uppercase">
            ✅ Disponibles
          </p>
          {itemsDisponibles.map((item) => {
            const cantEfectiva = item.cantidad_disponible ?? item.cantidad
            const esParcial = item.cantidad_disponible !== null && item.cantidad_disponible < item.cantidad
            return (
              <div key={item.id} className="flex justify-between text-sm">
                <span>
                  {item.nombre_producto}{' '}
                  <span className="text-muted-foreground">× {cantEfectiva}</span>
                  {esParcial && (
                    <span className="text-muted-foreground ml-1 text-xs">
                      (pediste {item.cantidad})
                    </span>
                  )}
                </span>
                <span>S/ {(item.precio_unitario * cantEfectiva).toFixed(2)}</span>
              </div>
            )
          })}
          <div className="flex justify-between border-t pt-2 text-sm font-medium">
            <span>Subtotal</span>
            <span>S/ {subtotalDisponible.toFixed(2)}</span>
          </div>
        </div>
      )}

      {itemsNoDisponibles.length > 0 && (
        <div className="flex flex-col gap-2 rounded-lg border border-red-100 bg-red-50/50 p-4">
          <p className="text-muted-foreground mb-1 text-xs font-semibold tracking-wider uppercase">
            ❌ No disponibles hoy
          </p>
          {itemsNoDisponibles.map((item) => (
            <div
              key={item.id}
              className="flex justify-between text-sm text-red-700/70 line-through"
            >
              <span>
                {item.nombre_producto} × {item.cantidad}
              </span>
              <span>S/ {(item.precio_unitario * item.cantidad).toFixed(2)}</span>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-col gap-3">
        {hayDisponibles && (
          <Button onClick={handleContinuar} disabled={loading}>
            {loading ? 'Confirmando...' : 'Continuar solo con lo disponible'}
          </Button>
        )}
        <Button variant={hayDisponibles ? 'outline' : 'default'} onClick={handleAgregarOtros} disabled={loading}>
          Agregar otros productos
        </Button>
        <Button variant="outline" onClick={handleCancelar} disabled={loading}>
          {loading ? 'Cancelando...' : 'Cancelar pedido'}
        </Button>
      </div>
    </div>
  )
}
