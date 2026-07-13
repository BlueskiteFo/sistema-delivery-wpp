import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { verifyDashboardSession } from '@/lib/dashboard-session'
import { DASHBOARD_PATH, DASHBOARD_SESSION_COOKIE, LOGIN_PATH } from '@/lib/constants'

// Defensa en profundidad (ADR-026): el gate principal vive en el proxy (capa 2).
// Este layout re-verifica el JWT — no solo la existencia de la cookie.
export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const cookieStore = await cookies()
  const session = cookieStore.get(DASHBOARD_SESSION_COOKIE)
  const valid = session ? await verifyDashboardSession(session.value) : false

  if (!valid) {
    redirect(`${LOGIN_PATH}?redirectTo=${DASHBOARD_PATH}`)
  }

  return <>{children}</>
}
