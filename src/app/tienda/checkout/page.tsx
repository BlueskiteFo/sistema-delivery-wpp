import { cookies } from 'next/headers'
import { verifyWaSession } from '@/lib/wa-session'
import { getClienteById } from '@/lib/db/clientes'
import { getDireccionDefault } from '@/lib/db/direcciones'
import { CheckoutForm, type CheckoutPrefill } from './CheckoutForm'
import { WA_SESSION_COOKIE, PERU_PHONE_PREFIX } from '@/lib/constants'

export default async function CheckoutPage() {
  let prefill: CheckoutPrefill | null = null
  let esRegistrado = false
  // Teléfono ya verificado (sesión del bot u OTP previo) — null para visitantes web
  // sin sesión, que verifican por OTP dentro del checkout (ADR-035).
  let telefonoVerificado: string | null = null

  const cookieStore = await cookies()
  const sessionCookie = cookieStore.get(WA_SESSION_COOKIE)
  if (sessionCookie) {
    const payload = await verifyWaSession(sessionCookie.value)
    if (payload) {
      telefonoVerificado = payload.phone.replace(PERU_PHONE_PREFIX, '')
    }
    if (payload?.cliente_id) {
      esRegistrado = true
      const [clienteRes, dirRes] = await Promise.all([
        getClienteById(payload.cliente_id),
        getDireccionDefault(payload.cliente_id),
      ])
      if (clienteRes.data) {
        prefill = {
          nombre: `${clienteRes.data.nombre} ${clienteRes.data.apellidos}`,
          telefono: clienteRes.data.telefono.replace(PERU_PHONE_PREFIX, ''),
          direccion: dirRes.data?.direccion ?? '',
          lat: dirRes.data?.lat != null ? Number(dirRes.data.lat) : null,
          lng: dirRes.data?.lng != null ? Number(dirRes.data.lng) : null,
        }
      }
    }
  }

  return (
    <CheckoutForm
      prefill={prefill}
      esRegistrado={esRegistrado}
      telefonoVerificado={telefonoVerificado}
    />
  )
}
