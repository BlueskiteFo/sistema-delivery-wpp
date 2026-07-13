import { createSupabaseServiceClient } from '@/lib/supabase-service'
import { TIMEZONE_LIMA } from '@/lib/constants'

export default async function HistorialPage() {
  const supabase = createSupabaseServiceClient()

  const { data: pedidos } = await supabase
    .from('pedidos')
    .select(
      `
      id,
      cliente_nombre,
      cliente_telefono,
      cliente_direccion,
      subtotal,
      costo_delivery,
      total,
      metodo_pago,
      estado,
      notas,
      motivo_cancelacion,
      created_at,
      entregado_at,
      items_pedido (
        id,
        nombre_producto,
        cantidad,
        precio_unitario
      )
    `
    )
    .in('estado', ['entregado', 'cancelado'])
    .order('created_at', { ascending: false })

  return (
    <main className="bg-background min-h-screen p-6">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-foreground text-2xl font-bold">Historial de pedidos</h1>
          <a
            href="/dashboard"
            className="text-muted-foreground text-sm underline-offset-4 hover:underline"
          >
            ← Volver al dashboard
          </a>
        </div>

        {!pedidos || pedidos.length === 0 ? (
          <p className="text-muted-foreground">Aún no hay pedidos en historial.</p>
        ) : (
          <ul className="space-y-4">
            {pedidos.map((pedido) => {
              const esEntregado = pedido.estado === 'entregado'
              const fechaRef = esEntregado ? pedido.entregado_at : pedido.created_at
              const fechaLabel = esEntregado ? 'Entregado' : 'Creado'
              const fecha = fechaRef
                ? new Date(fechaRef).toLocaleString('es-PE', {
                    dateStyle: 'short',
                    timeStyle: 'short',
                    timeZone: TIMEZONE_LIMA,
                  })
                : '—'

              return (
                <li
                  key={pedido.id}
                  className="border-border bg-card space-y-3 rounded-xl border p-4 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-card-foreground font-semibold">{pedido.cliente_nombre}</p>
                      <p className="text-muted-foreground text-sm">{pedido.cliente_telefono}</p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                          esEntregado
                            ? 'bg-green-100 text-green-700'
                            : 'bg-muted text-muted-foreground'
                        }`}
                      >
                        {esEntregado ? 'Entregado' : 'Cancelado'}
                      </span>
                      <span className="text-muted-foreground text-xs">
                        {fechaLabel}: {fecha}
                      </span>
                    </div>
                  </div>

                  <p className="text-muted-foreground text-sm">{pedido.cliente_direccion}</p>

                  <ul className="space-y-1">
                    {pedido.items_pedido.map((item) => (
                      <li key={item.id} className="flex justify-between text-sm">
                        <span>
                          {item.nombre_producto} × {item.cantidad}
                        </span>
                        <span className="text-muted-foreground">
                          S/ {(item.precio_unitario * item.cantidad).toFixed(2)}
                        </span>
                      </li>
                    ))}
                  </ul>

                  <div className="border-border flex justify-between border-t pt-2 text-sm">
                    <span className="text-muted-foreground">Delivery</span>
                    <span>S/ {pedido.costo_delivery.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between font-semibold">
                    <span>Total</span>
                    <span>S/ {pedido.total.toFixed(2)}</span>
                  </div>

                  {pedido.notas && (
                    <p className="text-muted-foreground text-xs italic">{pedido.notas}</p>
                  )}

                  {!esEntregado && pedido.motivo_cancelacion && (
                    <p className="rounded-md bg-red-50 px-3 py-2 text-xs text-red-700">
                      Motivo de cancelación: {pedido.motivo_cancelacion}
                    </p>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </main>
  )
}
