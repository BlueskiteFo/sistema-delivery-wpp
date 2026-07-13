import { NextResponse, type NextRequest } from 'next/server'
import { serverEnv } from '@/lib/env/server'
import { signDashboardSession } from '@/lib/dashboard-session'
import { DASHBOARD_SESSION_COOKIE } from '@/lib/constants'

export async function POST(request: NextRequest) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'PIN requerido' }, { status: 400 })
  }

  if (
    typeof body !== 'object' ||
    body === null ||
    typeof (body as Record<string, unknown>).pin !== 'string'
  ) {
    return NextResponse.json({ error: 'PIN requerido' }, { status: 400 })
  }

  const pin = (body as { pin: string }).pin

  if (pin !== serverEnv.DASHBOARD_PIN) {
    return NextResponse.json({ error: 'PIN incorrecto' }, { status: 401 })
  }

  // JWT firmado (ADR-026) — ya no es una constante forjable.
  // path '/' para que la cookie llegue a /api/* (el gate PIN del proxy la valida ahí).
  // sameSite lax para que viaje al navegar al dashboard desde el redirect de login.
  const token = await signDashboardSession()
  const response = NextResponse.json({ ok: true })
  response.cookies.set(DASHBOARD_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 86400,
    secure: process.env.NODE_ENV === 'production',
  })

  return response
}
