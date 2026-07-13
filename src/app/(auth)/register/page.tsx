import type { Metadata } from 'next'
import { RegisterForm } from '@/components/shared/RegisterForm'

export const metadata: Metadata = { title: 'Crear cuenta' }

interface RegisterPageProps {
  searchParams: Promise<{ redirectTo?: string }>
}

export default async function RegisterPage({ searchParams }: RegisterPageProps) {
  const { redirectTo } = await searchParams

  return (
    <main className="bg-background flex min-h-screen items-center justify-center">
      <RegisterForm redirectTo={redirectTo} />
    </main>
  )
}
