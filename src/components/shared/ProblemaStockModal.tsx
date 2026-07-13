'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import type { PedidoActivo } from '@/hooks/usePedidosPolling'
import { MENSAJES_RAPIDOS_STOCK } from '@/lib/constants'

type ItemEstado = {
  cantidad_disponible: number
  desactivar_catalogo: boolean
}

type Props = {
  pedido: PedidoActivo
  open: boolean
  onClose: () => void
  onRefresh: () => Promise<void>
}

export function ProblemaStockModal({ pedido, open, onClose, onRefresh }: Props) {
  const [itemsEstado, setItemsEstado] = useState<Record<string, ItemEstado>>(() => {
    const initial: Record<string, ItemEstado> = {}
    for (const item of pedido.items_pedido) {
      initial[item.id] = { cantidad_disponible: item.cantidad, desactivar_catalogo: false }
    }
    return initial
  })
  const [mensaje, setMensaje] = useState('')
  const [loading, setLoading] = useState(false)

  const hayFaltante = pedido.items_pedido.some(
    (item) => (itemsEstado[item.id]?.cantidad_disponible ?? item.cantidad) < item.cantidad
  )
  const canConfirm = hayFaltante && mensaje.trim().length >= 5

  function setCantidad(itemId: string, cantidad: number, cantidadOriginal: number) {
    setItemsEstado((prev) => ({
      ...prev,
      [itemId]: {
        cantidad_disponible: cantidad,
        // default: marcado si se pone en 0, desmarcado si es parcial (> 0)
        desactivar_catalogo: cantidad < cantidadOriginal ? cantidad === 0 : false,
      },
    }))
  }

  function toggleDesactivar(itemId: string) {
    setItemsEstado((prev) => ({
      ...prev,
      [itemId]: { ...prev[itemId], desactivar_catalogo: !prev[itemId].desactivar_catalogo },
    }))
  }

  async function handleConfirmar() {
    setLoading(true)

    const cantidades = pedido.items_pedido.map((item) => ({
      item_id: item.id,
      cantidad_disponible: itemsEstado[item.id]?.cantidad_disponible ?? item.cantidad,
    }))

    const items_desactivar = pedido.items_pedido
      .filter((item) => {
        const estado = itemsEstado[item.id]
        return (
          item.producto_id &&
          estado &&
          estado.cantidad_disponible < item.cantidad &&
          estado.desactivar_catalogo
        )
      })
      .map((item) => item.producto_id!)

    await fetch(`/api/pedidos/${pedido.id}/problema-stock`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cantidades, items_desactivar, mensaje: mensaje.trim() }),
    })

    await onRefresh()
    setLoading(false)
    onClose()
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Revisar stock — #{pedido.id.slice(0, 8).toUpperCase()}</DialogTitle>
          <DialogDescription className="sr-only">
            Ajusta la cantidad disponible de cada producto e ingresa un mensaje para el cliente.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <p className="text-muted-foreground text-sm">
            Ajusta la cantidad disponible de cada producto. Si hay cero de alguno, se enviará igual
            el link de ajuste al cliente.
          </p>

          <ul className="space-y-3">
            {pedido.items_pedido.map((item) => {
              const estado = itemsEstado[item.id]
              const cantDisp = estado?.cantidad_disponible ?? item.cantidad
              const hayFaltanteItem = cantDisp < item.cantidad

              return (
                <li key={item.id} className="space-y-1.5">
                  <div className="flex items-center gap-3">
                    <span className="flex-1 text-sm">
                      {item.nombre_producto}
                      <span className="text-muted-foreground ml-1 text-xs">
                        pediste: {item.cantidad}
                      </span>
                    </span>
                    <select
                      className="border-input bg-background rounded-md border px-2 py-1 text-sm"
                      value={cantDisp}
                      onChange={(e) =>
                        setCantidad(item.id, Number(e.target.value), item.cantidad)
                      }
                    >
                      {Array.from({ length: item.cantidad + 1 }, (_, i) => (
                        <option key={i} value={i}>
                          {i}
                        </option>
                      ))}
                    </select>
                  </div>

                  {hayFaltanteItem && item.producto_id && (
                    <label className="ml-1 flex cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        className="accent-primary h-3.5 w-3.5 cursor-pointer"
                        checked={estado?.desactivar_catalogo ?? false}
                        onChange={() => toggleDesactivar(item.id)}
                      />
                      <span className="text-muted-foreground text-xs">
                        Marcar como agotado en el catálogo
                      </span>
                    </label>
                  )}
                </li>
              )
            })}
          </ul>

          {!hayFaltante && (
            <p className="text-muted-foreground text-xs">
              Si todo tiene stock, usá &quot;Confirmar stock&quot;.
            </p>
          )}

          <div className="space-y-1.5">
            <label className="text-sm font-medium">Mensaje para el cliente</label>
            <div className="flex flex-wrap gap-1.5">
              {MENSAJES_RAPIDOS_STOCK.map((frase) => (
                <button
                  key={frase}
                  type="button"
                  className="border-input bg-background hover:bg-muted rounded-full border px-2.5 py-1 text-xs"
                  onClick={() => setMensaje(frase)}
                >
                  {frase}
                </button>
              ))}
            </div>
            <textarea
              className="border-input bg-background placeholder:text-muted-foreground focus-visible:ring-ring min-h-[80px] w-full rounded-md border px-3 py-2 text-sm focus-visible:ring-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
              placeholder="Ej: No tenemos el cheesecake disponible, pero sí el tres leches..."
              value={mensaje}
              onChange={(e) => setMensaje(e.target.value)}
            />
            <p className="text-muted-foreground text-xs">
              El cliente recibirá este mensaje por WhatsApp junto con el link para ajustar su
              pedido.
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" disabled={loading} onClick={onClose}>
            Cancelar
          </Button>
          <Button disabled={!canConfirm || loading} onClick={handleConfirmar}>
            {loading ? 'Enviando...' : 'Confirmar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
