'use client'

import { Suspense, useActionState } from 'react'
import { useFormStatus } from 'react-dom'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { loginAction, type LoginFormState } from '@/actions/clientes'
import { REGISTRO_CLIENTE_PATH } from '@/lib/constants'

const initialState: LoginFormState = { step: 'dni' }

function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus()
  return (
    <Button type="submit" disabled={pending} className="w-full">
      {pending ? 'Procesando…' : label}
    </Button>
  )
}

function LoginCliente() {
  const [state, action] = useActionState(loginAction, initialState)
  // returnTo: adónde volver tras iniciar sesión (ej. el checkout). Lo valida la action.
  const returnTo = useSearchParams().get('returnTo') ?? ''
  const registroHref = returnTo
    ? `${REGISTRO_CLIENTE_PATH}?returnTo=${encodeURIComponent(returnTo)}`
    : REGISTRO_CLIENTE_PATH

  // ── Derivar a registro ────────────────────────────────────────────────────────
  if (state.step === 'registro') {
    return (
      <div className="mx-auto mt-16 max-w-sm space-y-4 text-center">
        <p className="text-foreground">No encontramos una cuenta con ese DNI.</p>
        <Button asChild className="w-full">
          <Link href={registroHref}>Crear cuenta</Link>
        </Button>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="text-muted-foreground text-sm underline"
        >
          Intentar con otro DNI
        </button>
      </div>
    )
  }

  return (
    <div className="mx-auto mt-16 max-w-sm">
      <h1 className="mb-6 text-center text-xl font-semibold">Iniciar sesión</h1>

      {/* ── Paso 1: DNI ────────────────────────────────────────────────────────── */}
      {state.step === 'dni' && (
        <form action={action} className="space-y-4">
          <input type="hidden" name="returnTo" value={returnTo} />
          <div className="space-y-1.5">
            <Label htmlFor="dni">DNI</Label>
            <Input
              id="dni"
              name="dni"
              type="text"
              inputMode="numeric"
              maxLength={8}
              autoComplete="off"
              autoFocus
              placeholder="12345678"
            />
          </div>
          {state.error && (
            <p className="text-destructive text-sm">{state.error}</p>
          )}
          <SubmitButton label="Enviar código" />
        </form>
      )}

      {/* ── Paso 2: Código OTP ─────────────────────────────────────────────────── */}
      {state.step === 'codigo' && (
        <form action={action} className="space-y-4">
          <input type="hidden" name="returnTo" value={returnTo} />
          <p className="text-muted-foreground text-sm text-center">
            Te enviamos un código de 6 dígitos por WhatsApp
            {state.maskedPhone ? ` al número terminado en ${state.maskedPhone}` : ''}.
          </p>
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
          {state.error && (
            <p className="text-destructive text-sm">{state.error}</p>
          )}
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
      )}
    </div>
  )
}

// useSearchParams exige un boundary de Suspense en páginas App Router
export default function LoginClientePage() {
  return (
    <Suspense fallback={null}>
      <LoginCliente />
    </Suspense>
  )
}
