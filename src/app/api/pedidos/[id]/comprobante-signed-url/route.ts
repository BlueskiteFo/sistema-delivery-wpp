import { NextResponse } from 'next/server'
import { createSupabaseServiceClient } from '@/lib/supabase-service'
import { createSignedUrl } from '@/lib/storage'
import { COMPROBANTES_BUCKET } from '@/lib/constants'

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = createSupabaseServiceClient()

  const { data: pedido } = await supabase
    .from('pedidos')
    .select('comprobante_url')
    .eq('id', id)
    .single()

  if (!pedido?.comprobante_url) {
    return NextResponse.json({ data: null, error: 'Sin comprobante' }, { status: 404 })
  }

  const { data, error } = await createSignedUrl(COMPROBANTES_BUCKET, pedido.comprobante_url, 3600, {
    admin: true,
  })

  if (error || !data) {
    return NextResponse.json({ data: null, error: 'Error al generar URL' }, { status: 500 })
  }

  return NextResponse.json({ data: { signedUrl: data }, error: null })
}
