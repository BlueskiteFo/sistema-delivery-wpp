import { cookies } from 'next/headers'
import Link from 'next/link'
import { verifyWaSession } from '@/lib/wa-session'
import { getPedidosByCliente } from '@/lib/db/pedidos'
import { WA_SESSION_COOKIE, LOGIN_CLIENTE_PATH, TIMEZONE_LIMA } from '@/lib/constants'

export default async function MisPedidosPage() {
  const cookieStore = await cookies()
  const sessionCookie = cookieStore.get(WA_SESSION_COOKIE)
  const payload = sessionCookie ? await verifyWaSession(sessionCookie.value) : null

  if (!payload?.cliente_id) {
    return (
      <div className="flex flex-col items-center gap-4 py-16 text-center">
        <p className="text-muted-foreground">Para ver tu historial, inicia sesión primero.</p>
        <Link href={LOGIN_CLIENTE_PATH} className="text-primary text-sm underline">
          Iniciar sesión
        </Link>
      </div>
    )
  }

  const { data: pedidos } = await getPedidosByCliente(payload.cliente_id)

  if (pedidos.length === 0) {
    return (
      <div className="py-16 text-center">
        <p className="text-muted-foreground">Aún no tienes pedidos. ¡Haz tu primer pedido!</p>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-xl font-semibold">Mis pedidos</h1>
      <ul className="flex flex-col gap-3">
        {pedidos.map((p) => (
          <li
            key={p.id}
            className="flex items-center justify-between rounded-lg border p-4 text-sm"
          >
            <div className="flex flex-col gap-0.5">
              <span className="font-medium">S/ {Number(p.total).toFixed(2)}</span>
              <span className="text-muted-foreground">
                {p.created_at
                  ? new Date(p.created_at).toLocaleDateString('es-PE', {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                      timeZone: TIMEZONE_LIMA,
                    })
                  : '—'}
              </span>
            </div>
            <span
              className={`rounded-full px-2 py-1 text-xs capitalize ${
                p.estado === 'entregado'
                  ? 'bg-green-100 text-green-700'
                  : p.estado === 'cancelado'
                    ? 'bg-gray-100 text-gray-500'
                    : 'bg-amber-100 text-amber-700'
              }`}
            >
              {p.estado.replace(/_/g, ' ')}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
