import 'server-only'
import { z } from 'zod'

/**
 * Variables de entorno del SERVIDOR — secretos que NUNCA deben llegar al cliente.
 *
 * Por qué `import 'server-only'`:
 * - Si por accidente un Client Component importa este archivo, el build de Next.js
 *   falla con un error claro. Es una garantía estructural, no convencional.
 *
 * Reglas:
 * - Cualquier var SIN prefijo NEXT_PUBLIC_ va acá: service_role, API keys,
 *   webhook secrets, JWT secrets, etc.
 * - Si una variable lleva NEXT_PUBLIC_ por accidente y contiene un secreto →
 *   bandera roja crítica.
 */

const ServerEnvSchema = z.object({
  SUPABASE_SERVICE_ROLE_KEY: z
    .string()
    .min(1, { message: 'SUPABASE_SERVICE_ROLE_KEY es obligatoria' }),
  // Firma de los JWT de sesión WA y de dashboard (ADR-022 original + ADR-026)
  WA_SESSION_SECRET: z
    .string()
    .min(32, { message: 'WA_SESSION_SECRET debe tener al menos 32 caracteres' }),
  // PIN compartido del dashboard del local (sin usuarios individuales en el MVP)
  DASHBOARD_PIN: z.string().min(1, { message: 'DASHBOARD_PIN es obligatorio' }),
  // Twilio — WhatsApp (bot de acceso + notificaciones de pedido)
  TWILIO_ACCOUNT_SID: z.string().min(1, { message: 'TWILIO_ACCOUNT_SID es obligatoria' }),
  TWILIO_AUTH_TOKEN: z.string().min(1, { message: 'TWILIO_AUTH_TOKEN es obligatoria' }),
  TWILIO_WHATSAPP_FROM: z.string().min(1, { message: 'TWILIO_WHATSAPP_FROM es obligatoria' }),
  // URL pública del webhook para validar la firma de Twilio.
  // Vacía en dev → se omite la validación de firma (Twilio Sandbox).
  TWILIO_WEBHOOK_URL: z.string().url().optional().or(z.literal('')),
  // Content SID de la plantilla de autenticación aprobada (HX...) para el OTP.
  // OBLIGATORIA en producción WABA: sin ventana de 24 h abierta, WhatsApp rechaza
  // texto libre — el OTP del checkout web solo llega como plantilla (ADR-035).
  // Vacía en dev/Sandbox → el OTP sale como mensaje de sesión normal.
  TWILIO_OTP_CONTENT_SID: z.string().min(1).optional().or(z.literal('')),
  // Sentry — source maps upload en CI (opcional; sin él los stack traces son minificados)
  SENTRY_AUTH_TOKEN: z.string().min(1).optional(),
})

const parsed = ServerEnvSchema.safeParse({
  SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
  WA_SESSION_SECRET: process.env.WA_SESSION_SECRET,
  DASHBOARD_PIN: process.env.DASHBOARD_PIN,
  TWILIO_ACCOUNT_SID: process.env.TWILIO_ACCOUNT_SID,
  TWILIO_AUTH_TOKEN: process.env.TWILIO_AUTH_TOKEN,
  TWILIO_WHATSAPP_FROM: process.env.TWILIO_WHATSAPP_FROM,
  TWILIO_WEBHOOK_URL: process.env.TWILIO_WEBHOOK_URL,
  TWILIO_OTP_CONTENT_SID: process.env.TWILIO_OTP_CONTENT_SID,
  SENTRY_AUTH_TOKEN: process.env.SENTRY_AUTH_TOKEN,
})

if (!parsed.success) {
  const issues = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n')
  throw new Error(
    `\n❌ Variables de entorno del servidor inválidas:\n${issues}\n\n   Verificar .env.local (ver .env.example)\n`
  )
}

export const serverEnv = parsed.data
