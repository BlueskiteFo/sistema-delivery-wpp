'use client'

import Link from 'next/link'
import { ShoppingCart } from 'lucide-react'
import { useCart } from '@/hooks/useCart'
import { APP_NAME, CARRITO_PATH, LOGIN_CLIENTE_PATH, MIS_PEDIDOS_PATH, TIENDA_PATH } from '@/lib/constants'
import { Logo } from '@/components/shared/Logo'

type Props = { isLoggedIn?: boolean }

export function CartNavbar({ isLoggedIn }: Props) {
  const { count } = useCart()

  return (
    <header className="bg-background/95 sticky top-0 z-50 border-b backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-2">
        <Link href={TIENDA_PATH} className="flex items-center" aria-label={APP_NAME}>
          <Logo size={44} />
        </Link>
        <div className="flex items-center gap-4">
          {isLoggedIn ? (
            <Link
              href={MIS_PEDIDOS_PATH}
              className="text-muted-foreground hover:text-foreground text-sm"
            >
              Mis pedidos
            </Link>
          ) : (
            <Link
              href={LOGIN_CLIENTE_PATH}
              className="bg-primary text-primary-foreground hover:bg-primary/90 rounded-md px-3 py-1.5 text-sm font-medium transition-colors"
            >
              Iniciar sesión
            </Link>
          )}
          <Link
            href={CARRITO_PATH}
            className="text-muted-foreground hover:text-foreground relative flex items-center"
          >
            <ShoppingCart className="h-5 w-5" />
            {count > 0 && (
              <span className="bg-primary text-primary-foreground absolute -top-2 -right-2 flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold">
                {count > 9 ? '9+' : count}
              </span>
            )}
          </Link>
        </div>
      </div>
    </header>
  )
}
