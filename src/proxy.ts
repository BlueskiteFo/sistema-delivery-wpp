import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { publicEnv } from '@/lib/env/public'
import {
  LOGIN_PATH,
  PUBLIC_ROUTES,
  PUBLIC_ROUTE_PREFIXES,
  WA_SESSION_COOKIE,
  WA_PHONE_COOKIE,
  PIN_GATED_PREFIXES,
  PIN_GATED_PEDIDO_ACTIONS,
  DASHBOARD_SESSION_COOKIE,
} from '@/lib/constants'
import { verifyWaSession } from '@/lib/wa-session'
import { verifyDashboardSession } from '@/lib/dashboard-session'

// Proxy unificado en 3 capas (orden estricto):
//   Capa 0 — intercambio ?t=TOKEN → cookies WA (cualquier ruta, SIEMPRE primero)
//   Capa 1 — gate PIN: rutas de staff, páginas y APIs (ADR-026)
//   Capa 2 — Supabase default-deny (ADR-012, postura del boilerplate)
// El gate WA de /tienda/** (ADR-022) se eliminó en ADR-035: la tienda es pública;
// la verificación del teléfono vive en el checkout (OTP) y en /api/pedidos/crear.

// Rutas de staff: prefijos (/dashboard, /api/dashboard, /api/motorizados) +
// acciones /api/pedidos/<uuid>/<action> matcheadas por sufijo.
function isPinGated(pathname: string): boolean {
  if (PIN_GATED_PREFIXES.some((prefix) => pathname.startsWith(prefix))) return true
  return (
    pathname.startsWith('/api/pedidos/') &&
    PIN_GATED_PEDIDO_ACTIONS.some((action) => pathname.endsWith(`/${action}`))
  )
}

export async function proxy(request: NextRequest) {
  const response = NextResponse.next({ request })
  const { pathname, searchParams } = request.nextUrl

  // ── Capa 0: intercambio ?t=TOKEN → cookies WA (cualquier ruta) ──────────────
  const tokenParam = searchParams.get('t')
  if (tokenParam) {
    const payload = await verifyWaSession(tokenParam)
    if (payload) {
      const cleanUrl = new URL(request.url)
      cleanUrl.searchParams.delete('t')
      const redirect = NextResponse.redirect(cleanUrl)
      redirect.cookies.set(WA_SESSION_COOKIE, tokenParam, {
        httpOnly: true,
        sameSite: 'lax',
        maxAge: 4 * 3600,
        path: '/',
      })
      // Next.js cookies.set() ya codifica el valor — no usar encodeURIComponent (doble encoding)
      redirect.cookies.set(WA_PHONE_COOKIE, payload.phone, {
        httpOnly: false,
        sameSite: 'lax',
        maxAge: 4 * 3600,
        path: '/',
      })
      return redirect
    }
    // Token inválido → redirigir a landing
    return NextResponse.redirect(new URL('/', request.url))
  }

  // ── Capa 1: gate PIN rutas de staff (ADR-026) ────────────────────────────────
  const pinGated = isPinGated(pathname)
  if (pinGated) {
    const cookie = request.cookies.get(DASHBOARD_SESSION_COOKIE)
    const valid = cookie ? await verifyDashboardSession(cookie.value) : false
    if (!valid) {
      if (pathname.startsWith('/api/')) {
        return NextResponse.json({ data: null, error: 'No autorizado' }, { status: 401 })
      }
      const loginUrl = new URL(LOGIN_PATH, request.url)
      loginUrl.searchParams.set('redirectTo', pathname + request.nextUrl.search)
      return NextResponse.redirect(loginUrl)
    }
  }

  // ── Capa 2: Supabase default-deny (ADR-012) ──────────────────────────────────
  const isPublic =
    (PUBLIC_ROUTES as readonly string[]).includes(pathname) ||
    PUBLIC_ROUTE_PREFIXES.some((prefix) => pathname.startsWith(prefix))
  const isClassified = isPublic || pinGated

  // Optimización aprobada (MIGRATION-PLAN §2.2): getUser() es un roundtrip de red
  // a Supabase y esta app hace polling cada 5 s sin usuarios Supabase en el MVP.
  // Se salta solo si la ruta ya fue clasificada Y no hay sesión Supabase que
  // refrescar. Ruta nueva sin clasificar → exige sesión Supabase (modo de falla
  // seguro). El refresh de sesión sigue funcionando para el auth boilerplate.
  const hasSupabaseCookies = request.cookies
    .getAll()
    .some((cookie) => cookie.name.startsWith('sb-'))

  if (isClassified && !hasSupabaseCookies) {
    return response
  }

  const supabase = createServerClient(
    publicEnv.NEXT_PUBLIC_SUPABASE_URL,
    publicEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  // getUser() verifica el JWT contra el servidor de Supabase — no confía en la cookie sin validar.
  // NUNCA usar getSession() en proxy: un cookie forjado puede bypassear la auth.
  // Esta llamada además refresca el token de sesión y escribe las cookies en `response`.
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!isClassified && !user) {
    const loginUrl = new URL(LOGIN_PATH, request.url)
    loginUrl.searchParams.set('redirectTo', pathname + request.nextUrl.search)
    return NextResponse.redirect(loginUrl)
  }

  return response
}

export const config = {
  matcher: [
    /*
     * Ejecutar proxy en todas las rutas excepto:
     * - _next/static (archivos estáticos)
     * - _next/image (optimización de imágenes)
     * - favicon.ico, archivos de public/
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
