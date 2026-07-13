import { signWaSession } from '@/lib/wa-session'
import { getMensaje, renderMensaje } from '@/lib/mensajes'
import { serverEnv } from '@/lib/env/server'
import { publicEnv } from '@/lib/env/public'
import { getClienteByTelefono } from '@/lib/db/clientes'
import { getUltimaBienvenida, registrarBienvenida } from '@/lib/db/bienvenidas'
import { manejarComprobanteEntrante } from '@/lib/services/comprobante-whatsapp'
import { createSupabaseServiceClient } from '@/lib/supabase-service'
import { logger } from '@/lib/observability/logger'
import { BIENVENIDA_SILENCIO_HORAS } from '@/lib/constants'

// Escapa caracteres reservados de XML — el mensaje es editable desde admin y puede traer & < >.
function escapeXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

// TwiML de respuesta. Con `null` responde <Response/> vacío: Twilio no envía
// nada al cliente y no se genera ningún mensaje cobrable (ADR-034).
function twimlResponse(mensaje: string | null): Response {
  const body = mensaje === null ? '' : `\n  <Message>${escapeXml(mensaje)}</Message>`
  const twiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>${body}
</Response>`
  return new Response(twiml, { headers: { 'Content-Type': 'text/xml' } })
}

export async function POST(request: Request) {
  const contentType = request.headers.get('content-type') ?? ''
  let params: Record<string, string> = {}

  if (contentType.includes('application/x-www-form-urlencoded')) {
    const text = await request.text()
    new URLSearchParams(text).forEach((v, k) => {
      params[k] = v
    })
  } else {
    // Fallback — body JSON para tests
    try {
      params = (await request.json()) as Record<string, string>
    } catch {
      return new Response('Bad Request', { status: 400 })
    }
  }

  // Validar firma Twilio en producción (vacía en dev → se omite — Twilio Sandbox)
  const webhookUrl = serverEnv.TWILIO_WEBHOOK_URL
  if (webhookUrl) {
    const signature = request.headers.get('X-Twilio-Signature') ?? ''
    // Importación dinámica — twilio no es compatible con Edge Runtime
    const twilio = (await import('twilio')).default
    if (!twilio.validateRequest(serverEnv.TWILIO_AUTH_TOKEN, signature, webhookUrl, params)) {
      return new Response('Forbidden', { status: 403 })
    }
  }

  const from = params['From'] ?? ''
  const phone = from.replace('whatsapp:', '')
  if (!phone) {
    return new Response('Bad Request', { status: 400 })
  }

  // Comprobante por WhatsApp (ADR-025 opción A): si el mensaje trae una imagen y
  // el cliente tiene un pedido esperando pago, se procesa como comprobante de pago.
  const respuestaComprobante = await manejarComprobanteEntrante(phone, params)
  if (respuestaComprobante) {
    return twimlResponse(respuestaComprobante)
  }

  // Dedupe de bienvenida (ADR-034): si el link vigente ya se envió hace menos de
  // 4 h, silencio. Evita pagar una respuesta por cada "gracias"/"ok" del cliente.
  // Fail-open: ante error de lectura se envía la bienvenida igual.
  const { data: ultimaBienvenida } = await getUltimaBienvenida(phone)
  if (
    ultimaBienvenida &&
    Date.now() - new Date(ultimaBienvenida).getTime() < BIENVENIDA_SILENCIO_HORAS * 60 * 60 * 1000
  ) {
    return twimlResponse(null)
  }

  // Reconocimiento por teléfono (D1): cliente registrado entra identificado sin DNI/OTP.
  const { data: clienteExistente } = await getClienteByTelefono(phone)
  const token = clienteExistente
    ? await signWaSession(phone, clienteExistente.id, clienteExistente.dni)
    : await signWaSession(phone)
  const link = `${publicEnv.NEXT_PUBLIC_APP_URL}/tienda?t=${token}`

  const supabase = createSupabaseServiceClient()
  const { data: cfgSoporte } = await supabase
    .from('config')
    .select('valor')
    .eq('clave', 'whatsapp_soporte')
    .maybeSingle()

  const template = await getMensaje('msg_wa_bienvenida')
  const mensaje = renderMensaje(template, { link, soporte: cfgSoporte?.valor ?? '' })

  const { error: dedupeError } = await registrarBienvenida(phone)
  if (dedupeError) {
    // No bloquea la respuesta — solo se pierde el dedupe para este teléfono
    logger.warn('webhook whatsapp: no se pudo registrar la bienvenida', {
      error: dedupeError,
    })
  }

  return twimlResponse(mensaje)
}
