import type { NextConfig } from 'next'
import { withSentryConfig } from '@sentry/nextjs'

/**
 * Headers de seguridad básicos aplicados a todas las rutas.
 *
 * NO incluido todavía: CSP (Content-Security-Policy). Configurar al pasar a
 * producción — requiere nonce por request en proxy.ts y allowlist por SDK
 * (Sentry, PostHog, pasarela de pagos, etc.). Ver tasks/modules.md →
 * "Observabilidad producción" para la tarea de activación.
 */
const securityHeaders = [
  // Previene clickjacking — la app no se puede embeber en un <iframe> externo.
  { key: 'X-Frame-Options', value: 'DENY' },
  // El browser respeta el Content-Type del servidor — evita MIME sniffing.
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  // Solo envía origen (no path/query) a sitios externos en navegación cross-origin.
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  // APIs sensibles desactivadas por default. Cada módulo que necesite una las habilita explícitamente.
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=(), interest-cohort=()',
  },
]

// HSTS solo en producción — fuerza HTTPS por 2 años en browsers que ya visitaron.
// En dev rompería localhost http://.
if (process.env.NODE_ENV === 'production') {
  securityHeaders.push({
    key: 'Strict-Transport-Security',
    value: 'max-age=63072000; includeSubDomains; preload',
  })
}

const nextConfig: NextConfig = {
  // sharp es un módulo nativo — si Next.js intenta empaquetarlo, el binario
  // (libvips) no llega al bundle serverless de Vercel y el runtime falla con
  // ERR_DLOPEN_FAILED. Como externo, Next.js lo deja como require normal y
  // el file tracer de Vercel sí incluye el binario correcto.
  serverExternalPackages: ['sharp'],
  async headers() {
    return [
      {
        source: '/:path*',
        headers: securityHeaders,
      },
    ]
  },
}

export default withSentryConfig(nextConfig, {
  // Subida de source maps — requiere SENTRY_ORG, SENTRY_PROJECT y SENTRY_AUTH_TOKEN en env
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  // Suprime output ruidoso del build (solo muestra en CI)
  silent: !process.env.CI,
  // Sube set mayor de archivos para mejor resolución de stack traces
  widenClientFileUpload: true,
  // Elimina source maps del bundle del cliente tras subirlos (API v10+)
  sourcemaps: {
    deleteSourcemapsAfterUpload: true,
  },
})
