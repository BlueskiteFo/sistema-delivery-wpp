import 'server-only'

/**
 * Logger estructurado en JSON para observabilidad.
 *
 * Por qué existe:
 * - Logs JSON son parseables por cualquier sistema (Vercel Logs, Datadog, Loki, etc.).
 * - Mantiene `request_id`, `user_id`, `organization_id` consistentes en toda la app.
 * - Cero dependencias — funciona desde el día 1 sin configuración.
 *
 * Cuándo NO usarlo:
 * - Para errores no manejados: Sentry los captura automáticamente una vez instalado
 *   (módulo "Observabilidad producción" en `tasks/modules.md`).
 *
 * Cuándo SÍ usarlo:
 * - Eventos de negocio (orden creada, pago procesado, usuario registrado).
 * - Errores esperados (validación, conflictos de negocio) que quieres rastrear sin Sentry.
 * - Auditoría de operaciones sensibles.
 */

type LogLevel = 'debug' | 'info' | 'warn' | 'error'

interface LogContext {
  request_id?: string
  user_id?: string
  organization_id?: string
  [key: string]: unknown
}

interface LogPayload extends LogContext {
  level: LogLevel
  message: string
  timestamp: string
  env: string
}

function emit(level: LogLevel, message: string, context: LogContext = {}): void {
  const payload: LogPayload = {
    level,
    message,
    timestamp: new Date().toISOString(),
    env: process.env.NODE_ENV ?? 'unknown',
    ...context,
  }

  // En dev, JSON pretty-printed para legibilidad; en prod, una línea por log para parseo.
  if (process.env.NODE_ENV === 'development') {
    console.log(JSON.stringify(payload, null, 2))
    return
  }

  const writer = level === 'error' || level === 'warn' ? console.error : console.log
  writer(JSON.stringify(payload))
}

export const logger = {
  debug: (message: string, context?: LogContext) => emit('debug', message, context),
  info: (message: string, context?: LogContext) => emit('info', message, context),
  warn: (message: string, context?: LogContext) => emit('warn', message, context),
  error: (message: string, context?: LogContext) => emit('error', message, context),
}
