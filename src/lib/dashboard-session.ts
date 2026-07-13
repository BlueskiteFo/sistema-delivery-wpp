import { SignJWT, jwtVerify } from 'jose'
import { serverEnv } from '@/lib/env/server'

// Sesión del dashboard firmada (ADR-026) — espejo de wa-session.ts.
// Reutiliza WA_SESSION_SECRET: los tokens son distinguibles por claims
// (WA lleva `phone`, dashboard lleva `scope`). Si se quiere rotación
// independiente en el futuro, introducir DASHBOARD_SESSION_SECRET acá.

const secret = new TextEncoder().encode(serverEnv.WA_SESSION_SECRET)
const DASHBOARD_SCOPE = 'dashboard'

export async function signDashboardSession(): Promise<string> {
  return new SignJWT({ scope: DASHBOARD_SCOPE })
    .setProtectedHeader({ alg: 'HS256' })
    .setExpirationTime('24h')
    .sign(secret)
}

export async function verifyDashboardSession(token: string): Promise<boolean> {
  try {
    const { payload } = await jwtVerify(token, secret)
    return payload.scope === DASHBOARD_SCOPE
  } catch {
    return false
  }
}
