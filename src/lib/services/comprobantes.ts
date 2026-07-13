import 'server-only'
import { createSupabaseServiceClient } from '@/lib/supabase-service'
import { uploadFile } from '@/lib/storage'
import { logger } from '@/lib/observability/logger'
import { COMPROBANTES_BUCKET } from '@/lib/constants'

export const COMPROBANTE_MAX_SIZE = 5 * 1024 * 1024
// HEIC/HEIF excluidos: el soporte depende del build nativo (libheif).
// Se acepta solo lo que sharp puede siempre decodificar.
export const COMPROBANTE_ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp']

/**
 * Procesa la imagen de un comprobante y la liga al pedido: re-encode con sharp,
 * subida al bucket privado y registro en `pedidos`. Compartido por la página web
 * (`subirComprobante`) y el webhook de WhatsApp (ADR-025 opción A).
 */
export async function procesarComprobante(
  pedidoId: string,
  buf: Buffer
): Promise<{ data: { path: string } | null; error: string | null }> {
  // Re-encode con sharp: neutraliza archivos maliciosos (MIME falsificado, decompression bombs),
  // normaliza a JPEG y limita resolución. El original nunca llega al bucket.
  let reencoded: Buffer
  try {
    // Import dinámico: sharp es un binario nativo que crasheó el webhook completo
    // cuando falló su carga en el runtime serverless (incluso para mensajes de texto,
    // porque el import estático se evalúa al cargar la ruta). Diferirlo a esta rama
    // limita un eventual fallo de carga al procesamiento de imágenes.
    const { default: sharp } = await import('sharp')
    reencoded = await sharp(buf, { limitInputPixels: 24_000_000 })
      .rotate()
      .resize({ width: 2000, height: 2000, fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 82 })
      .toBuffer()
  } catch (err) {
    logger.error('procesarComprobante: sharp re-encode', {
      pedido_id: pedidoId,
      error: err instanceof Error ? err.message : String(err),
    })
    return { data: null, error: 'La imagen no es válida' }
  }

  const blob = new Blob([Uint8Array.from(reencoded)], { type: 'image/jpeg' })
  const { error: uploadError } = await uploadFile(COMPROBANTES_BUCKET, pedidoId, blob, {
    contentType: 'image/jpeg',
    upsert: true,
    admin: true,
  })

  if (uploadError) {
    logger.error('procesarComprobante: storage upload', { pedido_id: pedidoId, error: uploadError })
    return { data: null, error: 'Error al subir el archivo' }
  }

  const supabase = createSupabaseServiceClient()
  const { error: dbError } = await supabase
    .from('pedidos')
    .update({ comprobante_url: pedidoId, comprobante_recibido_at: new Date().toISOString() })
    .eq('id', pedidoId)

  if (dbError) {
    logger.error('procesarComprobante: db update', { pedido_id: pedidoId, error: dbError.message })
    return { data: null, error: 'Error al registrar el comprobante' }
  }

  return { data: { path: pedidoId }, error: null }
}
