'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { ProblemaStockModal } from '@/components/shared/ProblemaStockModal'
import { TIMEZONE_LIMA } from '@/lib/constants'
import type { PedidoActivo } from '@/hooks/usePedidosPolling'

type MotorizadoOption = { id: string; nombre: string }

const METODO_PAGO_LABEL: Record<string, string> = {
  contra_entrega: 'Contra entrega',
  online: 'Pago online',
}

type Props = {
  pedido: PedidoActivo
  onRefresh: () => Promise<void>
}

export function PedidoCard({ pedido, onRefresh }: Props) {
  const [loading, setLoading] = useState(false)
  const [modalAbierto, setModalAbierto] = useState(false)
  const [cancelando, setCancelando] = useState(false)
  const [motivoCancelacion, setMotivoCancelacion] = useState('')
  const [seleccionandoMotorizado, setSeleccionandoMotorizado] = useState(false)
  const [motorizados, setMotorizados] = useState<MotorizadoOption[]>([])
  const [loadingMotorizados, setLoadingMotorizados] = useState(false)
  const [motorizadoSeleccionado, setMotorizadoSeleccionado] = useState('')
  const [comprobanteViewUrl, setComprobanteViewUrl] = useState<string | null>(null)
  const [loadingComprobante, setLoadingComprobante] = useState(false)

  async function iniciarEntrega() {
    setSeleccionandoMotorizado(true)
    setLoadingMotorizados(true)
    const res = await fetch('/api/motorizados')
    const json = (await res.json()) as { data: MotorizadoOption[] | null; error: string | null }
    setMotorizados(json.data ?? [])
    setLoadingMotorizados(false)
  }

  async function verComprobanteHandler() {
    setLoadingComprobante(true)
    const res = await fetch(`/api/pedidos/${pedido.id}/comprobante-signed-url`)
    const json = (await res.json()) as { data: { signedUrl: string } | null; error: string | null }
    setLoadingComprobante(false)
    if (json.data) setComprobanteViewUrl(json.data.signedUrl)
  }

  function cancelarSeleccionMotorizado() {
    setSeleccionandoMotorizado(false)
    setMotorizadoSeleccionado('')
    setMotorizados([])
  }

  async function handleAccion(ruta: string, body?: Record<string, unknown>) {
    setLoading(true)
    await fetch(`/api/pedidos/${pedido.id}/${ruta}`, {
      method: 'PATCH',
      ...(body
        ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
        : {}),
    })
    await onRefresh()
    setLoading(false)
  }

  const fecha = pedido.created_at
    ? new Date(pedido.created_at).toLocaleString('es-PE', {
        dateStyle: 'short',
        timeStyle: 'short',
        timeZone: TIMEZONE_LIMA,
      })
    : '—'

  // Para problema_stock mostrar solo los items con alguna cantidad disponible (> 0 o sin ajuste)
  const itemsAMostrar =
    pedido.estado === 'problema_stock'
      ? pedido.items_pedido.filter((item) => item.cantidad_disponible !== 0)
      : pedido.items_pedido

  // En problema_stock el total real aún no está recalculado en DB (eso pasa al confirmar /ajuste)
  // Mostramos el estimado calculado desde los items visibles con su cantidad efectiva
  const totalMostrado =
    pedido.estado === 'problema_stock'
      ? itemsAMostrar.reduce(
          (acc, item) =>
            acc + item.precio_unitario * (item.cantidad_disponible ?? item.cantidad),
          0
        ) + pedido.costo_delivery
      : pedido.total

  return (
    <>
      <article className="border-border bg-card space-y-3 rounded-xl border p-4 shadow-sm">
        <header className="flex items-start justify-between gap-2">
          <div>
            <p className="text-card-foreground font-semibold">{pedido.cliente_nombre}</p>
            <p className="text-muted-foreground text-sm">{pedido.cliente_telefono}</p>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1">
            <span className="font-mono text-xs font-medium">
              #{pedido.id.slice(0, 8).toUpperCase()}
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                pedido.metodo_pago === 'online'
                  ? 'bg-secondary text-secondary-foreground'
                  : 'bg-muted text-muted-foreground'
              }`}
            >
              {METODO_PAGO_LABEL[pedido.metodo_pago] ?? pedido.metodo_pago}
            </span>
            <span className="text-muted-foreground text-xs" suppressHydrationWarning>
              {fecha}
            </span>
          </div>
        </header>

        <p className="text-muted-foreground text-sm">{pedido.cliente_direccion}</p>

        {pedido.estado === 'problema_stock' && pedido.mensaje_stock && (
          <p className="rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-800 italic">
            {pedido.mensaje_stock}
          </p>
        )}

        <ul className="space-y-1">
          {itemsAMostrar.map((item) => {
            const cantEfectiva = item.cantidad_disponible ?? item.cantidad
            const esParcial =
              pedido.estado === 'problema_stock' &&
              item.cantidad_disponible !== null &&
              item.cantidad_disponible < item.cantidad
            return (
              <li key={item.id} className="flex justify-between text-sm">
                <span>
                  {item.nombre_producto} × {cantEfectiva}
                  {esParcial && (
                    <span className="text-muted-foreground ml-1 text-xs">
                      (pediste {item.cantidad})
                    </span>
                  )}
                </span>
                <span className="text-muted-foreground">
                  S/ {(item.precio_unitario * cantEfectiva).toFixed(2)}
                </span>
              </li>
            )
          })}
        </ul>

        <div className="border-border flex justify-between border-t pt-2 text-sm">
          <span className="text-muted-foreground">Delivery</span>
          <span>S/ {pedido.costo_delivery.toFixed(2)}</span>
        </div>
        <div className="flex justify-between font-semibold">
          <span>Total</span>
          <span>S/ {totalMostrado.toFixed(2)}</span>
        </div>

        {pedido.notas && (
          <p className="text-muted-foreground truncate text-xs italic">{pedido.notas}</p>
        )}

        {pedido.estado === 'esperando_pago' && pedido.comprobante_url && (
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-green-50 px-2 py-0.5 text-xs font-medium text-green-700">
              📸 Comprobante recibido
            </span>
            <button
              type="button"
              className="text-muted-foreground text-xs underline disabled:opacity-50"
              onClick={verComprobanteHandler}
              disabled={loadingComprobante}
            >
              {loadingComprobante ? 'Cargando…' : 'Ver'}
            </button>
          </div>
        )}

        <footer className="flex flex-wrap gap-2 pt-1">
          {cancelando && (
            <div className="flex w-full flex-col gap-2">
              <label className="text-muted-foreground text-xs" htmlFor={`motivo-${pedido.id}`}>
                Motivo de la cancelación — el cliente lo recibirá por WhatsApp
              </label>
              <input
                id={`motivo-${pedido.id}`}
                type="text"
                maxLength={300}
                value={motivoCancelacion}
                onChange={(e) => setMotivoCancelacion(e.target.value)}
                placeholder="Ej: No podemos preparar tu pedido hoy"
                className="border-border rounded-md border px-2 py-1 text-sm"
              />
              <div className="flex gap-2">
                <Button
                  size="sm"
                  disabled={loading || motivoCancelacion.trim().length < 3}
                  onClick={async () => {
                    await handleAccion('cancelar', {
                      notificar: true,
                      motivo: motivoCancelacion.trim(),
                    })
                    setCancelando(false)
                    setMotivoCancelacion('')
                  }}
                >
                  Confirmar cancelación
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={loading}
                  onClick={() => {
                    setCancelando(false)
                    setMotivoCancelacion('')
                  }}
                >
                  Volver
                </Button>
              </div>
            </div>
          )}

          {!cancelando && pedido.estado === 'recibido' && (
            <>
              <Button size="sm" disabled={loading} onClick={() => handleAccion('confirmar-stock')}>
                Confirmar stock
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={loading}
                onClick={() => setModalAbierto(true)}
              >
                No hay stock
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={loading}
                onClick={() => setCancelando(true)}
              >
                Cancelar
              </Button>
            </>
          )}

          {!cancelando && pedido.estado === 'esperando_pago' && (
            <>
              <Button
                size="sm"
                disabled={loading}
                onClick={() => handleAccion('validar-pago', { metodo: 'online' })}
              >
                Pago online
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={loading}
                onClick={() => handleAccion('validar-pago', { metodo: 'contra_entrega' })}
              >
                Pago contra entrega
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={loading}
                onClick={() => setCancelando(true)}
              >
                Cancelar
              </Button>
            </>
          )}

          {!cancelando && pedido.estado === 'pendiente' && (
            <>
              {!seleccionandoMotorizado ? (
                <Button size="sm" disabled={loading} onClick={iniciarEntrega}>
                  Marcar entregado
                </Button>
              ) : (
                <div className="flex w-full flex-col gap-2">
                  {loadingMotorizados ? (
                    <p className="text-muted-foreground text-xs">Cargando motorizados…</p>
                  ) : motorizados.length === 0 ? (
                    <>
                      <p className="text-muted-foreground text-xs">
                        No hay motorizados activos. Regístralos en Admin → Motorizados para poder
                        marcar la entrega.
                      </p>
                      <Button
                        size="sm"
                        variant="outline"
                        className="self-start"
                        onClick={cancelarSeleccionMotorizado}
                      >
                        Volver
                      </Button>
                    </>
                  ) : (
                    <>
                      <select
                        className="border-border rounded-md border px-2 py-1 text-sm"
                        value={motorizadoSeleccionado}
                        onChange={(e) => setMotorizadoSeleccionado(e.target.value)}
                      >
                        <option value="">Seleccionar motorizado…</option>
                        {motorizados.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.nombre}
                          </option>
                        ))}
                      </select>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          disabled={loading || !motorizadoSeleccionado}
                          onClick={() =>
                            handleAccion('entregar', { motorizado_id: motorizadoSeleccionado })
                          }
                        >
                          Confirmar entrega
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={loading}
                          onClick={cancelarSeleccionMotorizado}
                        >
                          Cancelar
                        </Button>
                      </div>
                    </>
                  )}
                </div>
              )}
            </>
          )}

          {!cancelando && pedido.estado === 'problema_stock' && (
            <Button
              size="sm"
              variant="outline"
              disabled={loading}
              onClick={() => setCancelando(true)}
            >
              Cancelar
            </Button>
          )}
        </footer>
      </article>

      {modalAbierto && (
        <ProblemaStockModal
          pedido={pedido}
          open={modalAbierto}
          onClose={() => setModalAbierto(false)}
          onRefresh={onRefresh}
        />
      )}

      {comprobanteViewUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          onClick={() => setComprobanteViewUrl(null)}
        >
          <div className="relative w-full max-w-lg" onClick={(e) => e.stopPropagation()}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={comprobanteViewUrl}
              alt="Comprobante de pago"
              className="max-h-[80vh] w-full rounded-xl object-contain"
            />
            <button
              className="absolute -top-2 -right-2 flex h-7 w-7 items-center justify-center rounded-full bg-white text-sm shadow"
              onClick={() => setComprobanteViewUrl(null)}
            >
              ✕
            </button>
          </div>
        </div>
      )}
    </>
  )
}
