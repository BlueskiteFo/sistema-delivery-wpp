import type { Metadata } from 'next'
import { LoginForm } from '@/components/shared/LoginForm'
import { PinLoginForm } from '@/components/shared/PinLoginForm'
import { DASHBOARD_PATH } from '@/lib/constants'

export const metadata: Metadata = { title: 'Iniciar sesión' }

interface LoginPageProps {
  searchParams: Promise<{ redirectTo?: string; error?: string }>
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const { redirectTo, error } = await searchParams

  // Staff del local → formulario de PIN. El gate del proxy (ADR-026) redirige acá
  // con el path completo (/dashboard, /dashboard/historial, etc.) — por eso startsWith.
  if (redirectTo?.startsWith(DASHBOARD_PATH)) {
    return (
      <main className="bg-background flex min-h-screen items-center justify-center">
        <PinLoginForm redirectTo={redirectTo} />
      </main>
    )
  }

  return (
    <main className="bg-background flex min-h-screen items-center justify-center">
      <LoginForm redirectTo={redirectTo} callbackError={error} />
    </main>
  )
}
