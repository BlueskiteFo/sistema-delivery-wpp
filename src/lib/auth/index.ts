import 'server-only'
import { redirect } from 'next/navigation'
import type { User } from '@supabase/supabase-js'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { LOGIN_PATH } from '@/lib/constants'

/**
 * Capa de abstracción para auth.
 *
 * Por qué existe:
 * - Aísla el código de negocio del proveedor de auth (hoy Supabase).
 * - Si en el futuro se migra a Lucia, NextAuth, Clerk o similar, solo se
 *   reescribe este archivo — no las páginas ni los Server Actions.
 * - Centraliza la decisión `getUser()` vs `getSession()` (Lección 005).
 *
 * Reglas:
 * - Siempre `getUser()` en código server-side (valida JWT contra el servidor).
 * - Nunca `getSession()` aquí — esa queda reservada a client components.
 * - Importar desde Server Components, route handlers, Server Actions y API Routes.
 *   NO importar desde client components.
 */

/**
 * Devuelve el usuario autenticado o `null`.
 *
 * Server-side: valida el JWT contra Supabase. Supabase cachea la respuesta
 * dentro del mismo request, así que llamarlo en proxy y luego en la página
 * no duplica el round-trip.
 */
export async function getCurrentUser(): Promise<User | null> {
  const supabase = await createSupabaseServerClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  return user
}

/**
 * Devuelve el usuario autenticado o redirige a `/login`.
 *
 * Usar en Server Components de páginas protegidas. El `redirectTo` opcional
 * permite volver al recurso original tras el login.
 *
 * @example
 * ```ts
 * // src/app/dashboard/page.tsx
 * export default async function DashboardPage() {
 *   const user = await requireUser('/dashboard')
 *   return <Dashboard user={user} />
 * }
 * ```
 */
export async function requireUser(redirectTo?: string): Promise<User> {
  const user = await getCurrentUser()
  if (!user) {
    const url = redirectTo
      ? `${LOGIN_PATH}?redirectTo=${encodeURIComponent(redirectTo)}`
      : LOGIN_PATH
    redirect(url)
  }
  return user
}

/**
 * Cierra la sesión del usuario actual.
 *
 * Pensado para ser llamado desde Server Actions o route handlers. El callsite
 * decide adónde redirigir después (típicamente a `LOGIN_PATH`).
 */
export async function signOut(): Promise<void> {
  const supabase = await createSupabaseServerClient()
  await supabase.auth.signOut()
}
