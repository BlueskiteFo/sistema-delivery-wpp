'use client'

import { Suspense, useActionState, useState, useCallback } from 'react'
import { useFormStatus } from 'react-dom'
import { useSearchParams } from 'next/navigation'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { registrarClienteAction, type RegistroFormState } from '@/actions/clientes'
import { APP_NAME, LOGIN_CLIENTE_PATH } from '@/lib/constants'

const MapPicker = dynamic(
  () => import('@/components/shared/MapPicker').then((m) => ({ default: m.MapPicker })),
  { ssr: false }
)

const initialState: RegistroFormState = { step: 'datos' }

function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus()
  return (
    <Button type="submit" disabled={pending} className="w-full">
      {pending ? 'Procesando…' : label}
    </Button>
  )
}

function Registro() {
  const [state, action] = useActionState(registrarClienteAction, initialState)
  const [lat, setLat] = useState<number | null>(null)
  const [lng, setLng] = useState<number | null>(null)
  // returnTo: adónde volver tras crear la cuenta (ej. el checkout). Lo valida la action.
  const returnTo = useSearchParams().get('returnTo') ?? ''

  const handleLocationChange = useCallback((newLat: number, newLng: number) => {
    setLat(newLat)
    setLng(newLng)
  }, [])

  // ── Paso 2: Verificar OTP ─────────────────────────────────────────────────
  if (state.step === 'codigo') {
    return (
      <div className="mx-auto mt-16 max-w-sm">
        <h1 className="mb-2 text-center text-xl font-semibold">Verifica tu número</h1>
        <p className="text-muted-foreground mb-6 text-center text-sm">
          Te enviamos un código de 6 dígitos a tu WhatsApp.
        </p>
        <form action={action} className="space-y-4">
          <input type="hidden" name="returnTo" value={returnTo} />
          <div className="space-y-1.5">
            <Label htmlFor="codigo">Código</Label>
            <Input
              id="codigo"
              name="codigo"
              type="text"
              inputMode="numeric"
              maxLength={6}
              autoComplete="one-time-code"
              autoFocus
              placeholder="123456"
            />
          </div>
          {state.error && <p className="text-destructive text-sm">{state.error}</p>}
          <SubmitButton label="Verificar" />
          <p className="text-muted-foreground text-center text-sm">
            ¿No llegó el código?{' '}
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="underline"
            >
              Solicitar uno nuevo
            </button>
          </p>
        </form>
      </div>
    )
  }

  // ── Paso 1: Formulario de datos ───────────────────────────────────────────
  const e = state.errors ?? {}
  return (
    <div className="mx-auto mt-8 max-w-sm pb-10">
      <h1 className="mb-6 text-center text-xl font-semibold">Crear cuenta</h1>
      <form action={action} className="space-y-4">
        {/* lat/lng ocultos — se actualizan cuando el cliente toca el mapa */}
        <input type="hidden" name="lat" value={lat ?? ''} />
        <input type="hidden" name="lng" value={lng ?? ''} />

        {/* DNI */}
        <div className="space-y-1.5">
          <Label htmlFor="dni">DNI</Label>
          <Input
            id="dni"
            name="dni"
            type="text"
            inputMode="numeric"
            maxLength={8}
            autoComplete="off"
            placeholder="12345678"
          />
          {e.dni && <p className="text-destructive text-xs">{e.dni}</p>}
        </div>

        {/* Nombre y apellidos */}
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="nombre">Nombre</Label>
            <Input
              id="nombre"
              name="nombre"
              type="text"
              autoComplete="given-name"
              maxLength={100}
            />
            {e.nombre && <p className="text-destructive text-xs">{e.nombre}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="apellidos">Apellidos</Label>
            <Input
              id="apellidos"
              name="apellidos"
              type="text"
              autoComplete="family-name"
              maxLength={100}
            />
            {e.apellidos && <p className="text-destructive text-xs">{e.apellidos}</p>}
          </div>
        </div>

        {/* Teléfono */}
        <div className="space-y-1.5">
          <Label htmlFor="telefono">WhatsApp</Label>
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground shrink-0 text-sm">+51</span>
            <Input
              id="telefono"
              name="telefono"
              type="tel"
              inputMode="numeric"
              maxLength={9}
              autoComplete="tel-national"
              placeholder="999888777"
            />
          </div>
          {e.telefono && <p className="text-destructive text-xs">{e.telefono}</p>}
        </div>

        {/* Fecha de nacimiento (opcional) */}
        <div className="space-y-1.5">
          <Label htmlFor="fecha_nacimiento">
            Fecha de nacimiento{' '}
            <span className="text-muted-foreground text-xs font-normal">(opcional)</span>
          </Label>
          <Input
            id="fecha_nacimiento"
            name="fecha_nacimiento"
            type="date"
            autoComplete="bday"
          />
          {e.fecha_nacimiento && (
            <p className="text-destructive text-xs">{e.fecha_nacimiento}</p>
          )}
        </div>

        {/* Dirección */}
        <div className="space-y-1.5">
          <Label htmlFor="direccion">Dirección de entrega</Label>
          <Input
            id="direccion"
            name="direccion"
            type="text"
            autoComplete="street-address"
            maxLength={300}
            placeholder="Jr. Ejemplo 123"
          />
          {e.direccion && <p className="text-destructive text-xs">{e.direccion}</p>}
        </div>

        {/* Mapa (opcional) */}
        <div className="space-y-1.5">
          <Label>
            Ubica tu dirección en el mapa{' '}
            <span className="text-muted-foreground text-xs font-normal">(opcional)</span>
          </Label>
          <MapPicker onLocationChange={handleLocationChange} className="h-48 rounded-md" />
        </div>

        {/* Consentimiento Ley 29733 */}
        <div className="rounded-md border p-3 space-y-2">
          <p className="text-foreground/70 text-xs leading-relaxed">
            Al crear tu cuenta autorizas a {APP_NAME} a usar tus datos (nombre,
            DNI, teléfono, dirección y fecha de nacimiento) para gestionar tus pedidos,
            enviarte comunicaciones sobre tu pedido y mejorar el servicio. Tus datos no se
            comparten con terceros sin tu consentimiento. Puedes solicitar acceso,
            rectificación o cancelación escribiéndonos por WhatsApp.
            {/* TODO: Revisar con política de privacidad formal antes de producción (Ley 29733 §8) */}
          </p>
          <div className="flex items-start gap-2">
            <input
              id="consentimiento"
              name="consentimiento"
              type="checkbox"
              value="on"
              className="mt-0.5 h-4 w-4 shrink-0 rounded border border-input accent-primary"
            />
            <Label htmlFor="consentimiento" className="cursor-pointer text-xs leading-snug">
              Acepto el tratamiento de mis datos personales.
            </Label>
          </div>
          {e.consentimiento && (
            <p className="text-destructive text-xs">{e.consentimiento}</p>
          )}
        </div>

        {/* Error general */}
        {e._ && <p className="text-destructive text-sm">{e._}</p>}

        <SubmitButton label="Crear cuenta" />

        <p className="text-muted-foreground text-center text-sm">
          ¿Ya tienes cuenta?{' '}
          <Link
            href={
              returnTo
                ? `${LOGIN_CLIENTE_PATH}?returnTo=${encodeURIComponent(returnTo)}`
                : LOGIN_CLIENTE_PATH
            }
            className="underline"
          >
            Iniciar sesión
          </Link>
        </p>
      </form>
    </div>
  )
}

// useSearchParams exige un boundary de Suspense en páginas App Router
export default function RegistroPage() {
  return (
    <Suspense fallback={null}>
      <Registro />
    </Suspense>
  )
}
