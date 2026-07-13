import 'server-only'
import { serverEnv } from '@/lib/env/server'
import { publicEnv } from '@/lib/env/public'
import { getPedidoEsperandoPago } from '@/lib/db/pedidos'
import {
  procesarComprobante,
  COMPROBANTE_ALLOWED_TYPES,
  COMPROBANTE_MAX_SIZE,
} from '@/lib/services/comprobantes'
import { getMensaje, renderMensaje } from '@/lib/mensajes'
import { logger } from '@/lib/observability/logger'

function authHeaderTwilio(): string {
  const credentials = `${serverEnv.TWILIO_ACCOUNT_SID}:${serverEnv.TWILIO_AUTH_TOKEN}`
  return `Basic ${Buffer.from(credentials).toString('base64')}`
}

/**
 * Maneja la imagen entrante del webhook de WhatsApp como comprobante de pago
 * (ADR-025 opción A, activada por ADR-034): si el mensaje trae media y el teléfono
 * tiene un pedido en `esperando_pago`, descarga la imagen de Twilio y la procesa
 * con la misma lógica que la subida web.
 *
 * Retorna el texto de respuesta para el cliente, o `null` si el mensaje no aplica
 * (sin media, o sin pedido esperando pago) — el caller decide el fallback.
 */
export async function manejarComprobanteEntrante(
  telefono: string,
  params: Record<string, string>
): Promise<string | null> {
  const numMedia = Number(params['NumMedia'] ?? '0')
  if (!Number.isInteger(numMedia) || numMedia < 1) return null

  const { data: pedido } = await getPedidoEsperandoPago(telefono)
  if (!pedido) return null

  const linkComprobante = `${publicEnv.NEXT_PUBLIC_APP_URL}/pedido/${pedido.id}/comprobante`
  const responderError = async () =>
    renderMensaje(await getMensaje('msg_wa_comprobante_error'), { link: linkComprobante })

  const contentType = params['MediaContentType0'] ?? ''
  const mediaUrl = params['MediaUrl0'] ?? ''
  if (!COMPROBANTE_ALLOWED_TYPES.includes(contentType)) return responderError()

  // SSRF (Lección 019): solo se descarga de la API de Twilio por https.
  let url: URL
  try {
    url = new URL(mediaUrl)
  } catch {
    return responderError()
  }
  if (url.protocol !== 'https:' || url.hostname !== 'api.twilio.com') return responderError()

  // Descarga con basic auth. Twilio redirige a un URL firmado (S3) — fetch sigue
  // el redirect y descarta el header de auth al cambiar de host, que es lo correcto.
  let buf: Buffer
  try {
    const res = await fetch(url, { headers: { Authorization: authHeaderTwilio() } })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const bytes = await res.arrayBuffer()
    if (bytes.byteLength > COMPROBANTE_MAX_SIZE) return responderError()
    buf = Buffer.from(bytes)
  } catch (err) {
    logger.error('comprobante-whatsapp: descarga de media', {
      pedido_id: pedido.id,
      error: err instanceof Error ? err.message : String(err),
    })
    return responderError()
  }

  const { error } = await procesarComprobante(pedido.id, buf)
  if (error) return responderError()

  // Borrar el media de Twilio (best-effort): el comprobante ya vive en nuestro
  // bucket privado; no dejar datos de pago retenidos en un tercero.
  try {
    await fetch(url, { method: 'DELETE', headers: { Authorization: authHeaderTwilio() } })
  } catch {
    // no bloquea — la retención en Twilio expira sola
  }

  const template = await getMensaje('msg_wa_comprobante_recibido')
  return renderMensaje(template, {
    nombre: pedido.cliente_nombre,
    pedido: pedido.id.slice(0, 8).toUpperCase(),
  })
}
