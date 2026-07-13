import 'server-only'
import { randomInt, createHmac, timingSafeEqual } from 'crypto'
import { serverEnv } from '@/lib/env/server'
import {
  crearCodigo,
  eliminarCodigo,
  getCodigoVigente,
  marcarUsado,
  incrementarIntentos,
  contarSolicitudesRecientes,
} from '@/lib/db/otp'
import { sendWhatsApp, sendWhatsAppContent } from '@/lib/whatsapp'
import { getMensaje, renderMensaje } from '@/lib/mensajes'
import { logger } from '@/lib/observability/logger'

const OTP_EXPIRACION_MIN = 7
const OTP_MAX_INTENTOS = 5
const RATE_COOLDOWN_S = 60
const RATE_MAX_15MIN = 3
const RATE_MAX_DIA = 8

function hashCodigo(codigo: string): string {
  return createHmac('sha256', serverEnv.WA_SESSION_SECRET).update(codigo).digest('hex')
}

/**
 * Genera un código OTP de 6 dígitos, lo persiste hasheado y lo envía por WhatsApp.
 *
 * Rate limiting DB-based (D2): cooldown 60s / máx 3 por 15 min / máx 8 por día.
 * Enfoque insert-first: inserta antes de contar para reducir la ventana de TOCTOU.
 * Si el límite se excede, el registro insertado se elimina antes de retornar el error.
 */
export async function generarYEnviarCodigo(
  telefono: string,
  clienteId?: string | null
): Promise<{ data: null; error: string | null }> {
  const ahora = new Date()

  // randomInt(100000, 1000000) produce exactamente 6 dígitos (inclusive en ambos extremos)
  const codigo = String(randomInt(100000, 1000000))
  const codigoHash = hashCodigo(codigo)
  const expiraAt = new Date(ahora.getTime() + OTP_EXPIRACION_MIN * 60 * 1000).toISOString()

  // Insert-first: el row existe en DB antes del conteo → conteo incluye el row actual.
  // Dos requests concurrentes verán el row del otro y ambos quedarán bloqueados (correcto).
  const { data: otpRow, error: dbError } = await crearCodigo({
    telefono,
    codigoHash,
    expiraAt,
    clienteId,
  })
  if (dbError || !otpRow) {
    logger.error('otp: error al crear código en DB', { telefono, error: dbError })
    return { data: null, error: 'Error interno. Intenta de nuevo.' }
  }

  // Contar solicitudes DESPUÉS del insert (el row actual ya está incluido en el conteo).
  // Umbrales: cooldown >1 / 15min >MAX / día >MAX (no >=, porque el insert actual suma 1).
  const [res60s, res15min, resDia] = await Promise.all([
    contarSolicitudesRecientes(telefono, new Date(ahora.getTime() - RATE_COOLDOWN_S * 1000)),
    contarSolicitudesRecientes(telefono, new Date(ahora.getTime() - 15 * 60 * 1000)),
    contarSolicitudesRecientes(telefono, new Date(ahora.getTime() - 24 * 60 * 60 * 1000)),
  ])

  if (res60s.data > 1 || res15min.data > RATE_MAX_15MIN || resDia.data > RATE_MAX_DIA) {
    // Eliminar el row insertado antes de retornar el error de rate limit
    await eliminarCodigo(otpRow.id)
    if (res60s.data > 1) {
      return { data: null, error: 'Debes esperar antes de solicitar un nuevo código.' }
    }
    if (res15min.data > RATE_MAX_15MIN) {
      return { data: null, error: 'Demasiadas solicitudes. Intenta en unos minutos.' }
    }
    return { data: null, error: 'Has superado el límite diario. Intenta mañana.' }
  }

  // Producción WABA: el OTP puede ir a un teléfono SIN ventana de 24 h abierta
  // (checkout web, ADR-035) — ahí WhatsApp solo acepta plantillas aprobadas.
  // Con la env vacía (dev/Sandbox) sale como mensaje de sesión normal.
  let waError: string | null
  if (serverEnv.TWILIO_OTP_CONTENT_SID) {
    ;({ error: waError } = await sendWhatsAppContent(telefono, serverEnv.TWILIO_OTP_CONTENT_SID, {
      '1': codigo,
    }))
  } else {
    const template = await getMensaje('msg_wa_codigo')
    const mensaje = renderMensaje(template, { codigo })
    ;({ error: waError } = await sendWhatsApp(telefono, mensaje))
  }
  if (waError) {
    logger.error('otp: error al enviar código por WhatsApp', { telefono, error: waError })
    return { data: null, error: 'Error al enviar el código. Intenta de nuevo.' }
  }

  return { data: null, error: null }
}

/**
 * Verifica un código OTP. Aplica límite de intentos (5 por código) de forma atómica.
 * La reclamación de "usado" es condicional (atomic-CAS): si dos requests concurrentes
 * traen el código correcto, solo la primera retorna ok:true.
 */
export async function verificarCodigo(
  telefono: string,
  codigo: string
): Promise<{ ok: boolean; clienteId: string | null; error: string | null }> {
  const { data: otpRow, error: dbError } = await getCodigoVigente(telefono)
  if (dbError) {
    logger.error('otp: error al buscar código vigente', { telefono, error: dbError })
    return { ok: false, clienteId: null, error: 'Error interno. Intenta de nuevo.' }
  }

  if (!otpRow) {
    return { ok: false, clienteId: null, error: 'Código incorrecto o expirado.' }
  }

  if (otpRow.intentos >= OTP_MAX_INTENTOS) {
    return { ok: false, clienteId: null, error: 'Código bloqueado. Solicita uno nuevo.' }
  }

  const codigoHash = hashCodigo(codigo)
  const hashA = Buffer.from(codigoHash)
  const hashB = Buffer.from(otpRow.codigo_hash)

  // timingSafeEqual requiere misma longitud; ambos son hex SHA-256 (64 chars) — garantizado
  if (hashA.length !== hashB.length || !timingSafeEqual(hashA, hashB)) {
    const { error: incError } = await incrementarIntentos(otpRow.id)
    if (incError) {
      logger.error('otp: error al incrementar intentos', { id: otpRow.id, error: incError })
    }
    return { ok: false, clienteId: null, error: 'Código incorrecto.' }
  }

  // Marcar como usado de forma atómica (condicional: AND usado_at IS NULL)
  const { data: marcado, error: markError } = await marcarUsado(otpRow.id)
  if (markError) {
    logger.error('otp: error al marcar código como usado', { id: otpRow.id, error: markError })
    return { ok: false, clienteId: null, error: 'Error interno. Intenta de nuevo.' }
  }
  if (!marcado) {
    // El código fue reclamado por otra solicitud concurrente
    return { ok: false, clienteId: null, error: 'Código ya utilizado.' }
  }

  return { ok: true, clienteId: otpRow.cliente_id, error: null }
}
