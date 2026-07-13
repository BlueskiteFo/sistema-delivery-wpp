import type { ReactNode } from 'react'
import { cookies } from 'next/headers'
import { CartProvider } from '@/components/shared/CartProvider'
import { CartNavbar } from '@/components/shared/CartNavbar'
import { verifyWaSession } from '@/lib/wa-session'
import { WA_SESSION_COOKIE } from '@/lib/constants'

export default async function TiendaLayout({ children }: { children: ReactNode }) {
  const cookieStore = await cookies()
  const sessionCookie = cookieStore.get(WA_SESSION_COOKIE)
  const payload = sessionCookie ? await verifyWaSession(sessionCookie.value) : null
  const isLoggedIn = Boolean(payload?.cliente_id)

  return (
    <CartProvider>
      <CartNavbar isLoggedIn={isLoggedIn} />
      <main className="mx-auto max-w-5xl px-4 py-6">{children}</main>
    </CartProvider>
  )
}
