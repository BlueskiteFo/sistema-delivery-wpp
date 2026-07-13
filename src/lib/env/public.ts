import { z } from 'zod'

/**
 * Variables de entorno PÚBLICAS — seguro importar desde client y server.
 *
 * Por qué existe:
 * - Reemplaza `process.env.X!` (non-null assertion) por validación real al boot.
 * - Si una variable falta o tiene formato inválido, el servidor falla al
 *   arrancar con un mensaje claro — no en runtime en medio de una request.
 *
 * Reglas:
 * - Solo variables con prefijo NEXT_PUBLIC_*. Esas se inlinean al bundle del cliente.
 * - Secretos (service_role, API keys) van en `./server.ts`, NUNCA aquí.
 * - Para que Next detecte estáticamente las vars hay que referenciarlas explícitamente
 *   (no usar `process.env[key]` dinámico — no funciona en el bundle del cliente).
 */

const PublicEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z
    .string()
    .url({ message: 'NEXT_PUBLIC_SUPABASE_URL debe ser una URL válida' }),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z
    .string()
    .min(1, { message: 'NEXT_PUBLIC_SUPABASE_ANON_KEY es obligatoria' }),
  NEXT_PUBLIC_APP_NAME: z.string().min(1).optional(),
  NEXT_PUBLIC_APP_URL: z
    .string()
    .url({ message: 'NEXT_PUBLIC_APP_URL debe ser una URL válida' }),
  // Google Maps — selección de ubicación en checkout
  NEXT_PUBLIC_GOOGLE_MAPS_API_KEY: z
    .string()
    .min(1, { message: 'NEXT_PUBLIC_GOOGLE_MAPS_API_KEY es obligatoria' }),
  NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID: z
    .string()
    .min(1, { message: 'NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID es obligatoria' }),
  // Número WhatsApp del bot (link wa.me de la landing)
  NEXT_PUBLIC_WA_NUMBER: z
    .string()
    .min(1, { message: 'NEXT_PUBLIC_WA_NUMBER es obligatoria' }),
  // Sentry — error tracking (módulo observabilidad; opcional hasta activar)
  NEXT_PUBLIC_SENTRY_DSN: z.string().url().optional(),
  // Ubicación del local (origen del cálculo de delivery por radio)
  NEXT_PUBLIC_LOCAL_LAT: z.coerce.number({ message: 'NEXT_PUBLIC_LOCAL_LAT debe ser numérica' }),
  NEXT_PUBLIC_LOCAL_LNG: z.coerce.number({ message: 'NEXT_PUBLIC_LOCAL_LNG debe ser numérica' }),
  NEXT_PUBLIC_LOCAL_NOMBRE: z
    .string()
    .min(1, { message: 'NEXT_PUBLIC_LOCAL_NOMBRE es obligatoria' }),
  NEXT_PUBLIC_LOCAL_DIRECCION: z
    .string()
    .min(1, { message: 'NEXT_PUBLIC_LOCAL_DIRECCION es obligatoria' }),
})

const parsed = PublicEnvSchema.safeParse({
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  NEXT_PUBLIC_APP_NAME: process.env.NEXT_PUBLIC_APP_NAME,
  NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
  NEXT_PUBLIC_GOOGLE_MAPS_API_KEY: process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY,
  NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID: process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID,
  NEXT_PUBLIC_WA_NUMBER: process.env.NEXT_PUBLIC_WA_NUMBER,
  NEXT_PUBLIC_SENTRY_DSN: process.env.NEXT_PUBLIC_SENTRY_DSN,
  NEXT_PUBLIC_LOCAL_LAT: process.env.NEXT_PUBLIC_LOCAL_LAT,
  NEXT_PUBLIC_LOCAL_LNG: process.env.NEXT_PUBLIC_LOCAL_LNG,
  NEXT_PUBLIC_LOCAL_NOMBRE: process.env.NEXT_PUBLIC_LOCAL_NOMBRE,
  NEXT_PUBLIC_LOCAL_DIRECCION: process.env.NEXT_PUBLIC_LOCAL_DIRECCION,
})

if (!parsed.success) {
  const issues = parsed.error.issues
    .map((i) => `  - ${i.path.join('.')}: ${i.message}`)
    .join('\n')
  throw new Error(
    `\n❌ Variables de entorno públicas inválidas:\n${issues}\n\n   Verificar .env.local (ver .env.example)\n`
  )
}

export const publicEnv = parsed.data
