'use server'

import { z } from 'zod'
import { redirect } from 'next/navigation'
import { headers } from 'next/headers'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { signOut } from '@/lib/auth'
import { safeRedirect } from '@/lib/utils'
import { LOGIN_PATH } from '@/lib/constants'
import { publicEnv } from '@/lib/env/public'
import { emailSchema } from '@/lib/validators'

const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(8, { message: 'La contraseña debe tener al menos 8 caracteres.' }),
})

const registerSchema = z.object({
  email: emailSchema,
  password: z.string().min(8, { message: 'La contraseña debe tener al menos 8 caracteres.' }),
})

export type AuthState =
  | {
      error?: string
      fieldErrors?: {
        email?: string[]
        password?: string[]
      }
      values?: { email?: string }
      message?: string
    }
  | undefined

export async function loginAction(_prevState: AuthState, formData: FormData): Promise<AuthState> {
  const parsed = loginSchema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
  })

  const email = (formData.get('email') as string | null) ?? ''

  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors, values: { email } }
  }

  const redirectTo = formData.get('redirectTo') as string | null
  const supabase = await createSupabaseServerClient()
  const { error } = await supabase.auth.signInWithPassword(parsed.data)

  if (error) {
    return { error: 'Credenciales incorrectas. Verifica tu email y contraseña.', values: { email } }
  }

  redirect(safeRedirect(redirectTo))
}

export async function registerAction(
  _prevState: AuthState,
  formData: FormData
): Promise<AuthState> {
  const parsed = registerSchema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
  })

  const email = (formData.get('email') as string | null) ?? ''

  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors, values: { email } }
  }

  const redirectTo = formData.get('redirectTo') as string | null
  const origin = (await headers()).get('origin') ?? publicEnv.NEXT_PUBLIC_APP_URL
  const supabase = await createSupabaseServerClient()
  // El link del email de confirmación debe aterrizar en la route /callback.
  const { data, error } = await supabase.auth.signUp({
    ...parsed.data,
    options: {
      emailRedirectTo: origin ? `${origin}/callback` : undefined,
    },
  })

  if (error) {
    return { error: 'No se pudo crear la cuenta. Intenta de nuevo.', values: { email } }
  }

  if (!data.session) {
    // Email confirmation habilitado en Supabase — el usuario debe confirmar antes de tener sesión
    return {
      message: 'Te enviamos un enlace de confirmación. Revisa tu correo para activar tu cuenta.',
    }
  }

  redirect(safeRedirect(redirectTo))
}

export async function logoutAction(): Promise<void> {
  await signOut()
  redirect(LOGIN_PATH)
}
