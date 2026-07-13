import { createSupabaseServiceClient } from '@/lib/supabase-service'
import { createSignedUrl } from '@/lib/storage'
import { COMPROBANTES_BUCKET } from '@/lib/constants'
import { notFound } from 'next/navigation'
import { ComprobanteUpload } from './ComprobanteUpload'

export default async function ComprobantePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = createSupabaseServiceClient()

  const { data: pedido } = await supabase
    .from('pedidos')
    .select('id, cliente_nombre, total, estado, comprobante_url')
    .eq('id', id)
    .single()

  if (!pedido) notFound()

  if (pedido.estado !== 'esperando_pago') {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="text-3xl">🍰</p>
        <h1 className="text-xl font-semibold">
          {pedido.estado === 'cancelado' ? 'Pedido cancelado' : 'Pedido en proceso'}
        </h1>
        <p className="text-muted-foreground text-sm">
          {pedido.estado === 'cancelado'
            ? 'Este pedido fue cancelado y ya no acepta comprobantes.'
            : 'Tu comprobante ya fue recibido o el pedido ya no está pendiente de pago.'}
        </p>
      </main>
    )
  }

  let comprobanteExistenteUrl: string | null = null
  if (pedido.comprobante_url) {
    const { data } = await createSignedUrl(COMPROBANTES_BUCKET, pedido.comprobante_url, 3600, {
      admin: true,
    })
    comprobanteExistenteUrl = data
  }

  return (
    <main className="flex min-h-screen flex-col items-center gap-6 p-6">
      <div className="w-full max-w-sm space-y-1">
        <h1 className="text-xl font-bold">Subir comprobante de pago</h1>
        <p className="text-muted-foreground text-sm">
          Hola {pedido.cliente_nombre}, sube la captura de tu Yape o Plin para el pedido{' '}
          <span className="font-mono font-medium">#{id.slice(0, 8).toUpperCase()}</span>
        </p>
        <p className="text-sm font-medium">Total a pagar: S/ {Number(pedido.total).toFixed(2)}</p>
      </div>
      <ComprobanteUpload pedidoId={id} comprobanteExistenteUrl={comprobanteExistenteUrl} />
    </main>
  )
}
