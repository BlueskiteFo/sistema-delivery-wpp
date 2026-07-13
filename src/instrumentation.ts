import * as Sentry from '@sentry/nextjs'

export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    await import('../sentry.server.config')
  }
  if (process.env.NEXT_RUNTIME === 'edge') {
    await import('../sentry.edge.config')
  }
}

// Captura errores que Next.js envuelve en los error boundaries de React Server
// Components, route handlers y server actions (Next.js 15+). Sin esto, esos
// errores del servidor no llegan a Sentry. Recomendado por @sentry/nextjs.
export const onRequestError = Sentry.captureRequestError
