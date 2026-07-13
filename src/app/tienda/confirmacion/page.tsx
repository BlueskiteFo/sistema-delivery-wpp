import { notFound } from 'next/navigation'
import Link from 'next/link'
import { createSupabaseServiceClient } from '@/lib/supabase-service'
import { TIENDA_PATH } from '@/lib/constants'
import { ConfirmacionStatus } from './ConfirmacionStatus'

export default async function ConfirmacionPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const { id } = await searchParams
  const pedidoId = typeof id === 'string' ? id : undefined
  if (!pedidoId) notFound()

  const supabase = createSupabaseServiceClient()

  const [{ data: pedido }, { data: items }] = await Promise.all([
    supabase.from('pedidos').select('*').eq('id', pedidoId).single(),
    supabase.from('items_pedido').select('*').eq('pedido_id', pedidoId),
  ])

  if (!pedido) notFound()

  return (
    <div className="flex flex-col gap-6 py-8 pb-16">
      <div className="text-center">
        <div className="mb-2 text-4xl">🎉</div>
        <h1 className="text-xl font-semibold">¡Pedido recibido!</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Pedido #{pedido.id.slice(0, 8).toUpperCase()}
        </p>
      </div>

      <div className="flex flex-col gap-1.5 rounded-lg border p-4">
        <p className="text-muted-foreground mb-1 text-xs font-semibold tracking-wider uppercase">
          Cliente
        </p>
        <p className="text-sm font-medium">{pedido.cliente_nombre}</p>
        <p className="text-muted-foreground text-sm">{pedido.cliente_telefono}</p>
        <p className="text-muted-foreground text-sm">{pedido.cliente_direccion}</p>
        {pedido.notas && (
          <p className="text-muted-foreground mt-1 text-sm">Notas: {pedido.notas}</p>
        )}
      </div>

      <div className="flex flex-col gap-2 rounded-lg border p-4">
        <p className="text-muted-foreground mb-1 text-xs font-semibold tracking-wider uppercase">
          Productos
        </p>
        {(items ?? []).map((item) => (
          <div key={item.id} className="flex justify-between text-sm">
            <span className="text-muted-foreground">
              {item.nombre_producto} × {item.cantidad}
            </span>
            <span>S/ {(item.precio_unitario * item.cantidad).toFixed(2)}</span>
          </div>
        ))}
        <div className="flex flex-col gap-1 border-t pt-3 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Subtotal</span>
            <span>S/ {pedido.subtotal.toFixed(2)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Delivery</span>
            <span>S/ {pedido.costo_delivery.toFixed(2)}</span>
          </div>
          <div className="flex justify-between pt-1 text-base font-semibold">
            <span>Total</span>
            <span>S/ {pedido.total.toFixed(2)}</span>
          </div>
        </div>
      </div>

      <ConfirmacionStatus
        pedidoId={pedido.id}
        estadoInicial={pedido.estado}
        motivoInicial={pedido.motivo_cancelacion}
      />

      <Link
        href={TIENDA_PATH}
        className="text-muted-foreground text-center text-sm underline underline-offset-4"
      >
        Volver a la tienda
      </Link>
    </div>
  )
}
