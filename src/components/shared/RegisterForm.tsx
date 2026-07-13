'use client'

import { useActionState } from 'react'
import Link from 'next/link'
import { registerAction, type AuthState } from '@/actions/auth'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

interface RegisterFormProps {
  redirectTo?: string
}

export function RegisterForm({ redirectTo }: RegisterFormProps) {
  const [state, action, pending] = useActionState<AuthState, FormData>(registerAction, undefined)

  if (state?.message) {
    return (
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>Revisa tu correo</CardTitle>
          <CardDescription>{state.message}</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground text-sm">
            Una vez confirmada tu cuenta podrás{' '}
            <Link href="/login" className="hover:text-foreground underline underline-offset-4">
              iniciar sesión
            </Link>
            .
          </p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>Crear cuenta</CardTitle>
        <CardDescription>Ingresa tus datos para registrarte</CardDescription>
      </CardHeader>
      <CardContent>
        <form action={action} className="space-y-4" noValidate>
          {redirectTo && <input type="hidden" name="redirectTo" value={redirectTo} />}

          {state?.error && <p className="text-destructive text-sm">{state.error}</p>}

          <div className="space-y-1">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              maxLength={254}
              placeholder="tu@email.com"
              defaultValue={state?.values?.email}
            />
            {state?.fieldErrors?.email && (
              <p className="text-destructive text-xs">{state.fieldErrors.email[0]}</p>
            )}
          </div>

          <div className="space-y-1">
            <Label htmlFor="password">Contraseña</Label>
            <Input id="password" name="password" type="password" autoComplete="new-password" />
            {state?.fieldErrors?.password && (
              <p className="text-destructive text-xs">{state.fieldErrors.password[0]}</p>
            )}
          </div>

          <Button type="submit" className="w-full" disabled={pending}>
            {pending ? 'Creando cuenta...' : 'Crear cuenta'}
          </Button>

          <p className="text-muted-foreground text-center text-sm">
            ¿Ya tienes cuenta?{' '}
            <Link href="/login" className="hover:text-foreground underline underline-offset-4">
              Inicia sesión
            </Link>
          </p>
        </form>
      </CardContent>
    </Card>
  )
}
