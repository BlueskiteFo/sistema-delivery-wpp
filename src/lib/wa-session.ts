import { SignJWT, jwtVerify } from 'jose'
import { serverEnv } from '@/lib/env/server'

export type WaPayload = {
  phone: string
  cliente_id?: string
  dni?: string
}

const secret = new TextEncoder().encode(serverEnv.WA_SESSION_SECRET)

export async function signWaSession(
  phone: string,
  clienteId?: string | null,
  dni?: string | null
): Promise<string> {
  const jwtPayload: WaPayload = { phone }
  if (clienteId) jwtPayload.cliente_id = clienteId
  if (dni) jwtPayload.dni = dni
  return new SignJWT(jwtPayload)
    .setProtectedHeader({ alg: 'HS256' })
    .setExpirationTime('4h')
    .sign(secret)
}

export async function verifyWaSession(token: string): Promise<WaPayload | null> {
  try {
    const { payload } = await jwtVerify(token, secret)
    if (typeof payload.phone !== 'string') return null
    const result: WaPayload = { phone: payload.phone }
    if (typeof payload.cliente_id === 'string') result.cliente_id = payload.cliente_id
    if (typeof payload.dni === 'string') result.dni = payload.dni
    return result
  } catch {
    return null
  }
}
