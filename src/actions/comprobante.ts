'use server'

import { createSupabaseServiceClient } from '@/lib/supabase-service'
import {
  procesarComprobante,
  COMPROBANTE_MAX_SIZE,
  COMPROBANTE_ALLOWED_TYPES,
} from '@/lib/services/comprobantes'

export async function subirComprobante(
  pedidoId: string,
  formData: FormData
): Promise<{ data: { path: string } | null; error: string | null }> {
  const file = formData.get('file')
  if (!(file instanceof File)) return { data: null, error: 'Archivo requerido' }
  if (!COMPROBANTE_ALLOWED_TYPES.includes(file.type))
    return { data: null, error: 'Solo se aceptan imágenes (JPEG, PNG, WEBP)' }
  if (file.size > COMPROBANTE_MAX_SIZE)
    return { data: null, error: 'La imagen no puede superar 5 MB' }

  const supabase = createSupabaseServiceClient()

  const { data: pedido } = await supabase
    .from('pedidos')
    .select('estado')
    .eq('id', pedidoId)
    .single()

  if (!pedido) return { data: null, error: 'Pedido no encontrado' }
  if (pedido.estado !== 'esperando_pago') {
    return { data: null, error: 'El pedido ya no acepta comprobantes' }
  }

  // La confirmación al cliente la da la propia página (ADR-034: sin mensaje de
  // WhatsApp redundante — cada mensaje de servicio se cobra desde 2026-10-01).
  return procesarComprobante(pedidoId, Buffer.from(await file.arrayBuffer()))
}
