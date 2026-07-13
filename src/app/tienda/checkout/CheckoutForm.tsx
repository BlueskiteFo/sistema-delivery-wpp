'use client'

import { useState, useCallback, useEffect, useRef, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { z } from 'zod'
import dynamic from 'next/dynamic'
import { useCart } from '@/hooks/useCart'
import { Button } from '@/components/ui/button'
import { solicitarCodigoCheckout, verificarCodigoCheckout } from '@/actions/clientes'

const MapPicker = dynamic(
  () => import('@/components/shared/MapPicker').then((m) => ({ default: m.MapPicker })),
  { ssr: false }
)
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { toast } from 'sonner'
import {
  CARRITO_PATH,
  CHECKOUT_PATH,
  CONFIRMACION_PATH,
  LOGIN_CLIENTE_PATH,
  REGISTRO_CLIENTE_PATH,
  TIENDA_PATH,
  AJUSTE_STORAGE_KEY,
  PERU_PHONE_PREFIX,
} from '@/lib/constants'

export type CheckoutPrefill = {
  nombre: string
  telefono: string
  direccion: string
  lat: number | null
  lng: number | null
}

// El input maneja solo los 9 dígitos locales; el prefijo +51 se antepone al enviar.
// Convierte un número E.164 (+51XXXXXXXXX) al formato local de 9 dígitos del input.
function toLocalPhone(raw: string): string {
  return raw.replace(/\D/g, '').slice(-9)
}

const checkoutSchema = z.object({
  nombre: z.string().min(2, 'Ingresa tu nombre completo'),
  telefono: z
    .string()
    .regex(/^\d{9}$/, 'Ingresa tu número de 9 dígitos')
    .transform((v) => `${PERU_PHONE_PREFIX}${v}`),
  direccion: z.string().min(5, 'Ingresa tu dirección'),
  notas: z.string().optional(),
  lat: z.number({ invalid_type_error: 'Selecciona tu ubicación en el mapa' }),
  lng: z.number({ invalid_type_error: 'Selecciona tu ubicación en el mapa' }),
  metodo_pago: z.enum(['contra_entrega', 'online']),
})

export type CheckoutFormData = z.infer<typeof checkoutSchema>

type DeliveryState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ok'; precio: number; label: string; distanciaKm: number }
  | { status: 'error'; mensaje: string }

type DeliveryResponse = {
  data?: { precio: number; label: string; distanciaKm: number }
  error?: string
}

type CrearPedidoResponse = {
  data?: { pedido_id: string }
  error?: string
}

type AjusteResponse = {
  data?: { id: string; estado: string }
  error?: string
}

type AjusteData = {
  pedido_id: string
  cliente_nombre: string
  cliente_telefono: string
  cliente_direccion: string
  lat: number | null
  lng: number | null
  notas: string | null
  costo_delivery: number
}

type Props = {
  prefill?: CheckoutPrefill | null
  esRegistrado?: boolean
  /** Teléfono (9 dígitos locales) ya verificado por sesión WA — null para visitantes web */
  telefonoVerificado?: string | null
}

export function CheckoutForm({ prefill, esRegistrado, telefonoVerificado }: Props) {
  const router = useRouter()
  const { items, total, clear } = useCart()
  const [mounted, setMounted] = useState(false)

  const [nombre, setNombre] = useState(prefill?.nombre ?? '')
  const [telefono, setTelefono] = useState(prefill?.telefono ?? telefonoVerificado ?? '')
  // Verificación de teléfono (ADR-035): con sesión WA ya viene verificado; sin ella,
  // el visitante verifica por OTP aquí mismo antes de poder confirmar el pedido.
  const [verificado, setVerificado] = useState(Boolean(telefonoVerificado))
  const [otpEnviado, setOtpEnviado] = useState(false)
  const [codigo, setCodigo] = useState('')
  const [otpPending, setOtpPending] = useState(false)
  const [otpError, setOtpError] = useState<string | null>(null)
  const [direccion, setDireccion] = useState(prefill?.direccion ?? '')
  const [notas, setNotas] = useState('')
  const [lat, setLat] = useState<number | null>(prefill?.lat ?? null)
  const [lng, setLng] = useState<number | null>(prefill?.lng ?? null)
  const [metodoPago, setMetodoPago] = useState<'contra_entrega' | 'online'>('online')
  const [errors, setErrors] = useState<Partial<Record<keyof CheckoutFormData, string>>>({})
  const [delivery, setDelivery] = useState<DeliveryState>({ status: 'idle' })
  const [submitting, setSubmitting] = useState(false)
  const [ajusteData, setAjusteData] = useState<AjusteData | null>(null)
  const navigatedRef = useRef(false)
  // Clave de idempotencia (una por intento de compra): si el pedido se crea pero la
  // respuesta se pierde (red inestable), el reintento reutiliza la clave y el servidor
  // devuelve el pedido ya creado en vez de duplicarlo. Cambia si cambia el carrito.
  const idemKeyRef = useRef<string>(crypto.randomUUID())
  const cartFingerprint = JSON.stringify(items.map((i) => [i.id, i.cantidad]))
  useEffect(() => {
    idemKeyRef.current = crypto.randomUUID()
  }, [cartFingerprint])

  useEffect(() => {
    // Guard de hidratación + carga inicial de localStorage — patrón del original, portado fiel
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true)
    try {
      const raw = localStorage.getItem(AJUSTE_STORAGE_KEY)
      if (raw) {
        setAjusteData(JSON.parse(raw) as AjusteData)
      }
    } catch {
      // localStorage no disponible o datos corruptos — flujo normal
    }
  }, [])

  // Pre-llenar campos cuando viene de un ajuste (tiene prioridad sobre prefill)
  useEffect(() => {
    if (!ajusteData) return
    // Pre-fill desde datos de ajuste — patrón del original, portado fiel
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNombre(ajusteData.cliente_nombre)
    setTelefono(toLocalPhone(ajusteData.cliente_telefono))
    setDireccion(ajusteData.cliente_direccion)
    setNotas(ajusteData.notas ?? '')
    if (ajusteData.lat !== null) setLat(ajusteData.lat)
    if (ajusteData.lng !== null) setLng(ajusteData.lng)
  }, [ajusteData])

  useEffect(() => {
    if (mounted && items.length === 0 && !navigatedRef.current) router.replace(CARRITO_PATH)
  }, [mounted, items.length, router])

  // Ajuste vencido (auditoría 2026-07-12): los datos de ajuste en localStorage no
  // caducan solos — si el pedido ya no está en problema_stock (se canceló, se confirmó
  // o se auto-canceló), limpiarlos para no secuestrar compras nuevas en modo ajuste.
  useEffect(() => {
    if (!ajusteData) return
    let cancelado = false
    fetch(`/api/pedidos/${ajusteData.pedido_id}/estado`)
      .then((res) => res.json())
      .then((json: { data?: { estado?: string } | null }) => {
        if (cancelado || json.data?.estado === 'problema_stock') return
        try {
          localStorage.removeItem(AJUSTE_STORAGE_KEY)
        } catch {
          // sin localStorage — ignorar
        }
        setAjusteData(null)
        toast.info('Tu ajuste anterior ya no está vigente. Puedes hacer un pedido nuevo.')
      })
      .catch(() => {
        // sin red: no bloquear — el endpoint de ajuste re-valida en el servidor igual
      })
    return () => {
      cancelado = true
    }
  }, [ajusteData])

  const handleLocationChange = useCallback(async (newLat: number, newLng: number) => {
    setLat(newLat)
    setLng(newLng)
    setDelivery({ status: 'loading' })
    try {
      const res = await fetch(`/api/delivery/calcular?lat=${newLat}&lng=${newLng}`)
      const json = (await res.json()) as DeliveryResponse
      if (json.data) {
        setDelivery({ status: 'ok', ...json.data })
      } else {
        setDelivery({ status: 'error', mensaje: json.error ?? 'Zona fuera de rango' })
      }
    } catch {
      setDelivery({ status: 'error', mensaje: 'Error al calcular delivery' })
    }
  }, [])

  if (!mounted || (mounted && items.length === 0)) {
    return (
      <div className="flex flex-col gap-3 py-8">
        {[1, 2, 3].map((i) => (
          <div key={i} className="bg-muted h-20 animate-pulse rounded-lg" />
        ))}
      </div>
    )
  }

  const deliveryPrecio = delivery.status === 'ok' ? delivery.precio : 0
  const totalFinal = total + deliveryPrecio

  function limpiarAjuste() {
    try {
      localStorage.removeItem(AJUSTE_STORAGE_KEY)
    } catch {
      // sin localStorage — ignorar
    }
  }

  async function handleEnviarCodigo() {
    if (!/^\d{9}$/.test(telefono)) {
      setErrors((prev) => ({ ...prev, telefono: 'Ingresa tu número de 9 dígitos' }))
      return
    }
    setErrors((prev) => ({ ...prev, telefono: undefined }))
    setOtpPending(true)
    setOtpError(null)
    try {
      const { error } = await solicitarCodigoCheckout(telefono)
      if (error) {
        setOtpError(error)
      } else {
        setOtpEnviado(true)
        setCodigo('')
      }
    } catch {
      setOtpError('Error de conexión. Intenta de nuevo.')
    } finally {
      setOtpPending(false)
    }
  }

  async function handleVerificarCodigo() {
    setOtpPending(true)
    setOtpError(null)
    try {
      const { error } = await verificarCodigoCheckout(telefono, codigo)
      if (error) {
        setOtpError(error)
      } else {
        setVerificado(true)
        setOtpEnviado(false)
        toast.success('Teléfono verificado')
      }
    } catch {
      setOtpError('Error de conexión. Intenta de nuevo.')
    } finally {
      setOtpPending(false)
    }
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()

    const result = checkoutSchema.safeParse({
      nombre,
      telefono,
      direccion,
      notas: notas || undefined,
      lat: lat ?? undefined,
      lng: lng ?? undefined,
      metodo_pago: metodoPago,
    })

    if (!result.success) {
      const fieldErrors: Partial<Record<keyof CheckoutFormData, string>> = {}
      for (const issue of result.error.issues) {
        const field = issue.path[0] as keyof CheckoutFormData
        if (!fieldErrors[field]) fieldErrors[field] = issue.message
      }
      setErrors(fieldErrors)
      return
    }

    // El pedido nuevo exige teléfono verificado (ADR-035) — el servidor lo re-valida
    // con la cookie de sesión, esto solo evita un submit que va a fallar.
    if (!ajusteData && !verificado) {
      setErrors({ telefono: 'Verifica tu teléfono para confirmar el pedido' })
      return
    }

    setErrors({})
    setSubmitting(true)

    try {
      if (ajusteData) {
        // Modo ajuste — actualizar el pedido existente con el nuevo carrito
        const res = await fetch(`/api/pedidos/${ajusteData.pedido_id}/ajuste`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            items: items.map((i) => ({
              producto_id: i.id,
              nombre_producto: i.nombre,
              cantidad: i.cantidad,
              precio_unitario: i.precio,
            })),
            cliente_nombre: result.data.nombre,
            cliente_telefono: result.data.telefono,
            cliente_direccion: result.data.direccion,
            lat: result.data.lat,
            lng: result.data.lng,
            notas: result.data.notas,
            costo_delivery: deliveryPrecio,
          }),
        })
        const json = (await res.json()) as AjusteResponse
        if (json.data) {
          limpiarAjuste()
          navigatedRef.current = true
          clear()
          router.push(`${CONFIRMACION_PATH}?id=${ajusteData.pedido_id}`)
        } else if (res.status === 409) {
          limpiarAjuste()
          setAjusteData(null)
          toast.error('Este ajuste ya no es válido. El pedido cambió de estado.')
        } else {
          toast.error(json.error ?? 'Error al confirmar el ajuste')
        }
      } else {
        // Flujo normal — crear pedido nuevo
        const res = await fetch('/api/pedidos/crear', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            nombre: result.data.nombre,
            telefono: result.data.telefono,
            direccion: result.data.direccion,
            lat: result.data.lat,
            lng: result.data.lng,
            notas: result.data.notas,
            metodo_pago: result.data.metodo_pago,
            subtotal: total,
            costo_delivery: deliveryPrecio,
            total: totalFinal,
            idempotency_key: idemKeyRef.current,
            items: items.map((i) => ({
              producto_id: i.id,
              nombre: i.nombre,
              precio: i.precio,
              cantidad: i.cantidad,
            })),
          }),
        })
        const json = (await res.json()) as CrearPedidoResponse
        if (json.data?.pedido_id) {
          navigatedRef.current = true
          clear()
          router.push(`${CONFIRMACION_PATH}?id=${json.data.pedido_id}`)
        } else {
          toast.error(json.error ?? 'Error al crear el pedido')
        }
      }
    } catch {
      toast.error('Error de conexión. Intenta de nuevo.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleCancelarAjuste() {
    if (!ajusteData) return
    setSubmitting(true)
    try {
      await fetch(`/api/pedidos/${ajusteData.pedido_id}/cancelar`, { method: 'PATCH' })
      limpiarAjuste()
      navigatedRef.current = true
      clear()
      router.push(TIENDA_PATH)
    } catch {
      toast.error('Error al cancelar. Intenta de nuevo.')
    } finally {
      setSubmitting(false)
    }
  }

  const initialPosition =
    ajusteData?.lat && ajusteData?.lng
      ? { lat: ajusteData.lat, lng: ajusteData.lng }
      : prefill?.lat && prefill?.lng
        ? { lat: prefill.lat, lng: prefill.lng }
        : undefined

  return (
    <div className="flex flex-col gap-6 pb-16">
      <h1 className="text-xl font-semibold">
        {ajusteData ? 'Confirmar pedido ajustado' : 'Finalizar pedido'}
      </h1>

      {ajusteData && (
        <div className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Estás completando el pedido ajustado. Puedes cambiar los datos de envío si lo necesitas.
        </div>
      )}

      {/* Invitación a crear cuenta — solo invitados, justo en el punto de fricción */}
      {!esRegistrado && !ajusteData && (
        <div className="bg-primary/10 flex flex-col gap-2.5 rounded-lg px-4 py-3 text-sm">
          <p className="text-foreground">
            Crea tu cuenta y no vuelvas a escribir tus datos en cada pedido.
          </p>
          <div className="flex items-center gap-4">
            <Button asChild size="sm">
              <Link href={`${REGISTRO_CLIENTE_PATH}?returnTo=${CHECKOUT_PATH}`}>Crear cuenta</Link>
            </Button>
            <Link
              href={`${LOGIN_CLIENTE_PATH}?returnTo=${CHECKOUT_PATH}`}
              className="text-primary underline"
            >
              Ya tengo cuenta
            </Link>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-8">
        {/* ── Datos del cliente ── */}
        <section className="flex flex-col gap-4">
          <h2 className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
            Tus datos
          </h2>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="nombre">Nombre completo</Label>
            <Input
              id="nombre"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="María García"
            />
            {errors.nombre && <p className="text-destructive text-xs">{errors.nombre}</p>}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="telefono">Teléfono (WhatsApp)</Label>
            <div className="relative">
              <span className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-base select-none md:text-sm">
                +51
              </span>
              <Input
                id="telefono"
                type="tel"
                inputMode="numeric"
                maxLength={9}
                value={telefono}
                disabled={verificado && !ajusteData}
                onChange={(e) => {
                  setTelefono(e.target.value.replace(/\D/g, '').slice(0, 9))
                  setOtpEnviado(false)
                  setOtpError(null)
                }}
                placeholder="987654321"
                className="pl-12"
              />
            </div>
            {errors.telefono && <p className="text-destructive text-xs">{errors.telefono}</p>}

            {/* Verificación del teléfono (ADR-035) — solo pedidos nuevos */}
            {!ajusteData && verificado && (
              <div className="flex items-center gap-3 text-xs">
                <span className="text-green-700">✓ Número verificado</span>
                <button
                  type="button"
                  className="text-primary underline"
                  onClick={() => {
                    setVerificado(false)
                    setOtpEnviado(false)
                    setCodigo('')
                  }}
                >
                  Cambiar número
                </button>
              </div>
            )}

            {!ajusteData && !verificado && (
              <div className="flex flex-col gap-2 rounded-lg border p-3">
                {!otpEnviado ? (
                  <>
                    <p className="text-muted-foreground text-xs">
                      Te enviaremos un código por WhatsApp para confirmar tu número.
                    </p>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="self-start"
                      disabled={otpPending}
                      onClick={handleEnviarCodigo}
                    >
                      {otpPending ? 'Enviando…' : 'Enviar código por WhatsApp'}
                    </Button>
                  </>
                ) : (
                  <>
                    <Label htmlFor="codigo" className="text-xs">
                      Código recibido por WhatsApp
                    </Label>
                    <div className="flex gap-2">
                      <Input
                        id="codigo"
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        value={codigo}
                        onChange={(e) => setCodigo(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="123456"
                        className="max-w-32"
                      />
                      <Button
                        type="button"
                        size="sm"
                        disabled={otpPending || codigo.length !== 6}
                        onClick={handleVerificarCodigo}
                      >
                        {otpPending ? 'Verificando…' : 'Confirmar'}
                      </Button>
                    </div>
                    <button
                      type="button"
                      className="text-primary self-start text-xs underline"
                      disabled={otpPending}
                      onClick={handleEnviarCodigo}
                    >
                      Reenviar código
                    </button>
                  </>
                )}
                {otpError && <p className="text-destructive text-xs">{otpError}</p>}
              </div>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="notas">Notas (opcional)</Label>
            <Input
              id="notas"
              value={notas}
              onChange={(e) => setNotas(e.target.value)}
              placeholder="Sin azúcar, dejar en portería..."
            />
          </div>
        </section>

        {/* ── Dirección y mapa ── */}
        <section className="flex flex-col gap-4">
          <h2 className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
            Dirección de entrega
          </h2>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="direccion">Dirección</Label>
            <Input
              id="direccion"
              value={direccion}
              onChange={(e) => setDireccion(e.target.value)}
              placeholder="Jr. Libertad 123"
            />
            {errors.direccion && <p className="text-destructive text-xs">{errors.direccion}</p>}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label>Ubica tu dirección en el mapa</Label>
            <p className="text-muted-foreground text-xs">Arrastra el pin o haz clic en el mapa</p>
            <MapPicker
              onLocationChange={handleLocationChange}
              initialPosition={initialPosition}
              className="h-64 w-full rounded-lg border"
            />
            {errors.lat && <p className="text-destructive text-xs">{errors.lat}</p>}
          </div>

          <div className="flex items-center justify-between rounded-lg border p-3 text-sm">
            <span className="text-muted-foreground">Costo de delivery</span>
            {delivery.status === 'idle' && (
              <span className="text-muted-foreground">Selecciona tu ubicación</span>
            )}
            {delivery.status === 'loading' && (
              <span className="text-muted-foreground">Calculando...</span>
            )}
            {delivery.status === 'ok' && (
              <span className="font-medium">
                S/ {delivery.precio.toFixed(2)}{' '}
                <span className="text-muted-foreground font-normal">· {delivery.label}</span>
              </span>
            )}
            {delivery.status === 'error' && (
              <span className="text-destructive text-xs">{delivery.mensaje}</span>
            )}
          </div>
        </section>

        {/* ── Resumen ── */}
        <section className="flex flex-col gap-3">
          <h2 className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
            Resumen
          </h2>

          <div className="flex flex-col gap-2">
            {items.map((item) => (
              <div key={item.id} className="flex justify-between text-sm">
                <span className="text-muted-foreground">
                  {item.nombre} × {item.cantidad}
                </span>
                <span>S/ {(item.precio * item.cantidad).toFixed(2)}</span>
              </div>
            ))}
          </div>

          <div className="flex flex-col gap-1 border-t pt-3 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Subtotal</span>
              <span>S/ {total.toFixed(2)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Delivery</span>
              <span>{delivery.status === 'ok' ? `S/ ${delivery.precio.toFixed(2)}` : '—'}</span>
            </div>
            <div className="flex justify-between pt-2 text-base font-semibold">
              <span>Total</span>
              <span>S/ {totalFinal.toFixed(2)}</span>
            </div>
          </div>
        </section>

        {/* ── Método de pago ── */}
        {!ajusteData && (
          <section className="flex flex-col gap-3">
            <h2 className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
              Método de pago
            </h2>

            <div className="flex flex-col gap-2">
              <label
                className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 transition-colors ${metodoPago === 'online' ? 'border-foreground' : ''}`}
              >
                <input
                  type="radio"
                  name="metodo_pago"
                  value="online"
                  checked={metodoPago === 'online'}
                  onChange={() => setMetodoPago('online')}
                  className="accent-primary"
                />
                <div>
                  <p className="text-sm font-medium">Pago online</p>
                  <p className="text-muted-foreground text-xs">
                    Yape, Plin o transferencia — te enviaremos instrucciones por WhatsApp
                  </p>
                </div>
              </label>

              {/* CONTRA ENTREGA — oculto por decisión del cliente; lógica intacta en API y dashboard */}
              {false && (
                <label
                  className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 transition-colors ${metodoPago === 'contra_entrega' ? 'border-foreground' : ''}`}
                >
                  <input
                    type="radio"
                    name="metodo_pago"
                    value="contra_entrega"
                    checked={metodoPago === 'contra_entrega'}
                    onChange={() => setMetodoPago('contra_entrega')}
                    className="accent-primary"
                  />
                  <div>
                    <p className="text-sm font-medium">Contra entrega</p>
                    <p className="text-muted-foreground text-xs">
                      Paga en efectivo al recibir tu pedido
                    </p>
                  </div>
                </label>
              )}
            </div>
          </section>
        )}

        <div className="flex flex-col gap-3">
          <Button
            type="submit"
            className="w-full"
            disabled={
              delivery.status === 'idle' ||
              delivery.status === 'loading' ||
              delivery.status === 'error' ||
              submitting
            }
          >
            {submitting
              ? 'Confirmando...'
              : ajusteData
                ? 'Confirmar pedido ajustado'
                : 'Confirmar pedido'}
          </Button>

          {ajusteData && (
            <Button
              type="button"
              variant="outline"
              className="text-destructive hover:text-destructive w-full"
              disabled={submitting}
              onClick={handleCancelarAjuste}
            >
              Cancelar pedido
            </Button>
          )}
        </div>
      </form>
    </div>
  )
}
