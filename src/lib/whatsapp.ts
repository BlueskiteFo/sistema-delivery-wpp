import twilio from 'twilio'
import { serverEnv } from '@/lib/env/server'

export async function sendWhatsApp(
  to: string,
  body: string
): Promise<{ data: { sid: string } | null; error: string | null }> {
  const dest = to.startsWith('whatsapp:') ? to : `whatsapp:${to}`

  try {
    const client = twilio(serverEnv.TWILIO_ACCOUNT_SID, serverEnv.TWILIO_AUTH_TOKEN)
    const message = await client.messages.create({
      from: serverEnv.TWILIO_WHATSAPP_FROM,
      to: dest,
      body,
    })
    return { data: { sid: message.sid }, error: null }
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Error desconocido enviando WhatsApp'
    return { data: null, error: msg }
  }
}

/**
 * Envía una plantilla aprobada de WhatsApp (Twilio Content API). Necesaria para
 * mensajes SIN ventana de 24 h abierta — WhatsApp rechaza texto libre fuera de
 * ventana (p. ej. el OTP del checkout web, ADR-035).
 */
export async function sendWhatsAppContent(
  to: string,
  contentSid: string,
  variables: Record<string, string>
): Promise<{ data: { sid: string } | null; error: string | null }> {
  const dest = to.startsWith('whatsapp:') ? to : `whatsapp:${to}`

  try {
    const client = twilio(serverEnv.TWILIO_ACCOUNT_SID, serverEnv.TWILIO_AUTH_TOKEN)
    const message = await client.messages.create({
      from: serverEnv.TWILIO_WHATSAPP_FROM,
      to: dest,
      contentSid,
      contentVariables: JSON.stringify(variables),
    })
    return { data: { sid: message.sid }, error: null }
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Error desconocido enviando WhatsApp'
    return { data: null, error: msg }
  }
}
