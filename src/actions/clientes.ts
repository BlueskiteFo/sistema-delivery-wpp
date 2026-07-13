'use server'

import { z } from 'zod'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { dniSchema } from '@/lib/billing/validators/dni'
import { nombrePersonaSchema, dateOnlyIsoSchema } from '@/lib/validators'
import { getClienteByDni, getClienteByTelefono, createCliente } from '@/lib/db/clientes'
import { upsertDireccionDefault } from '@/lib/db/direcciones'
import { generarYEnviarCodigo, verificarCodigo } from '@/lib/services/otp'
import { signWaSession } from '@/lib/wa-session'
import { WA_SESSION_COOKIE, WA_PHONE_COOKIE, TIENDA_PATH, PERU_PHONE_PREFIX } from '@/lib/constants'
import { logger } from '@/lib/observability/logger'

export type LoginFormState =
  | { step: 'dni'; error?: string }
  | { step: 'codigo'; dni: string; maskedPhone?: string; error?: string }
  | { step: 'registro'; dni: string }

type PendingRegistro = {
  dni: string
  nombre: string
  apellidos: string
  fecha_nacimiento: string | null
  direccion: string
  lat: number | null
  lng: number | null
}

export type RegistroFormState =
  | { step: 'datos'; errors?: Partial<Record<string, string>> }
  | { step: 'codigo'; telefono: string; pendingData: PendingRegistro; error?: string }

const maskPhone = (p: string) => '****' + p.slice(-4)

// returnTo viene de un hidden input — solo se aceptan destinos dentro de la tienda
// (evita open redirect). Sin valor válido → catálogo.
function destinoSeguro(raw: FormDataEntryValue | null): string {
  if (typeof raw === 'string' && (raw === TIENDA_PATH || raw.startsWith(`${TIENDA_PATH}/`))) {
    return raw
  }
  return TIENDA_PATH
}

const COOKIE_OPTIONS = {
  sameSite: 'lax' as const,
  maxAge: 4 * 3600,
  path: '/',
}

export async function loginAction(
  prevState: LoginFormState,
  formData: FormData
): Promise<LoginFormState> {
  // ── Paso 1: Solicitar código ──────────────────────────────────────────────────
  if (prevState.step === 'dni') {
    const raw = formData.get('dni')
    const parse = dniSchema.safeParse(raw)
    if (!parse.success) {
      return { step: 'dni', error: 'DNI inválido. Debe tener 8 dígitos numéricos.' }
    }
    const dni = parse.data

    const { data: cliente, error: dbError } = await getClienteByDni(dni)
    if (dbError) {
      logger.error('login: error buscando cliente por DNI', { error: dbError })
      return { step: 'dni', error: 'Error interno. Intenta de nuevo.' }
    }
    if (!cliente) {
      // DNI no registrado → derivar a registro (el DNI en Perú es público; no es enumeración)
      return { step: 'registro', dni }
    }

    const { error: otpError } = await generarYEnviarCodigo(cliente.telefono, cliente.id)
    if (otpError) {
      return { step: 'dni', error: otpError }
    }

    return { step: 'codigo', dni, maskedPhone: maskPhone(cliente.telefono) }
  }

  // ── Paso 2: Verificar código ──────────────────────────────────────────────────
  if (prevState.step === 'codigo') {
    const { dni } = prevState
    const codigo = (formData.get('codigo') as string | null)?.trim() ?? ''

    if (!codigo) {
      return { step: 'codigo', dni, error: 'Ingresa el código.' }
    }

    const { data: cliente, error: dbError } = await getClienteByDni(dni)
    if (dbError || !cliente) {
      logger.error('login: cliente no encontrado al verificar código', { dni })
      return { step: 'codigo', dni, error: 'Error interno. Intenta de nuevo.' }
    }

    const { ok, error: verError } = await verificarCodigo(cliente.telefono, codigo)
    if (!ok) {
      return { step: 'codigo', dni, error: verError ?? 'Código incorrecto.' }
    }

    // Código correcto → ascender la sesión con cliente_id y dni
    const newToken = await signWaSession(cliente.telefono, cliente.id, cliente.dni)
    const cookieStore = await cookies()
    cookieStore.set(WA_SESSION_COOKIE, newToken, { httpOnly: true, ...COOKIE_OPTIONS })
    cookieStore.set(WA_PHONE_COOKIE, cliente.telefono, { httpOnly: false, ...COOKIE_OPTIONS })

    redirect(destinoSeguro(formData.get('returnTo')))
  }

  return prevState
}

// ─── Schema de registro ────────────────────────────────────────────────────────
const registroSchema = z.object({
  dni: dniSchema,
  nombre: nombrePersonaSchema,
  apellidos: z
    .string()
    .trim()
    .min(1, { message: 'Los apellidos son obligatorios.' })
    .max(100, { message: 'Apellidos muy largos.' })
    .transform((s) => s.normalize('NFC').replace(/\s+/g, ' ')),
  // El input muestra 9 dígitos locales; la action antepone +51 antes de guardar
  telefono: z
    .string()
    .trim()
    .regex(/^\d{9}$/, { message: 'Ingresa 9 dígitos sin el +51.' })
    .transform((v) => `${PERU_PHONE_PREFIX}${v}`),
  fecha_nacimiento: z.preprocess(
    (v) => (v === '' || v == null ? null : v),
    dateOnlyIsoSchema.nullable()
  ),
  direccion: z
    .string()
    .trim()
    .min(5, { message: 'Ingresa tu dirección completa.' })
    .max(300, { message: 'Dirección muy larga.' }),
  lat: z.preprocess(
    (v) => (v === '' || v == null ? null : Number(v)),
    z.number().min(-90).max(90).nullable()
  ),
  lng: z.preprocess(
    (v) => (v === '' || v == null ? null : Number(v)),
    z.number().min(-180).max(180).nullable()
  ),
  consentimiento: z
    .string()
    .optional()
    .refine((v) => v === 'on', { message: 'Debes aceptar el tratamiento de tus datos.' }),
})

export async function registrarClienteAction(
  prevState: RegistroFormState,
  formData: FormData
): Promise<RegistroFormState> {
  // ── Paso 2: Verificar OTP y ENTONCES crear la cuenta ────────────────────────
  // (HIGH-1 fix) La cuenta NO se crea hasta que el teléfono esté verificado.
  // (HIGH-2 fix) La sesión se firma con datos que vienen de la DB, no de prevState.
  if (prevState.step === 'codigo') {
    const codigo = (formData.get('codigo') as string | null)?.trim() ?? ''
    if (!codigo) return { ...prevState, error: 'Ingresa el código.' }

    const { ok, error: verError } = await verificarCodigo(prevState.telefono, codigo)
    if (!ok) return { ...prevState, error: verError ?? 'Código incorrecto.' }

    // Teléfono verificado → crear la cuenta ahora
    const { pendingData, telefono } = prevState
    const { data: cliente, error: createError } = await createCliente({
      dni: pendingData.dni,
      telefono,
      nombre: pendingData.nombre,
      apellidos: pendingData.apellidos,
      fecha_nacimiento: pendingData.fecha_nacimiento,
      consentimiento_at: new Date().toISOString(),
    })
    if (createError || !cliente) {
      // El DNI o el teléfono pudieron registrarse por otra sesión durante la ventana del OTP
      if (createError?.includes('clientes_telefono_unique')) {
        return { ...prevState, error: 'Este número ya tiene una cuenta. Inicia sesión con tu DNI.' }
      }
      if (createError?.includes('duplicate') || createError?.includes('unique')) {
        return { ...prevState, error: 'Este DNI ya fue registrado. Inicia sesión.' }
      }
      logger.error('registro: error al crear cliente tras verificar OTP', { error: createError })
      return { ...prevState, error: 'Error interno. Intenta de nuevo.' }
    }

    // Guardar dirección por defecto (no bloquea si falla)
    const { error: dirError } = await upsertDireccionDefault(cliente.id, {
      direccion: pendingData.direccion,
      lat: pendingData.lat,
      lng: pendingData.lng,
    })
    if (dirError) {
      logger.warn('registro: error al guardar dirección', {
        error: dirError,
        clienteId: cliente.id,
      })
    }

    // Firmar sesión con datos del cliente recién obtenidos de DB
    const newToken = await signWaSession(cliente.telefono, cliente.id, cliente.dni)
    const cookieStore = await cookies()
    cookieStore.set(WA_SESSION_COOKIE, newToken, { httpOnly: true, ...COOKIE_OPTIONS })
    cookieStore.set(WA_PHONE_COOKIE, cliente.telefono, { httpOnly: false, ...COOKIE_OPTIONS })
    redirect(destinoSeguro(formData.get('returnTo')))
  }

  // ── Paso 1: Validar datos y enviar OTP (SIN crear cuenta todavía) ────────
  const raw = Object.fromEntries(formData)
  const parse = registroSchema.safeParse(raw)
  if (!parse.success) {
    const errors: Partial<Record<string, string>> = {}
    for (const [field, msgs] of Object.entries(parse.error.flatten().fieldErrors)) {
      if (msgs && msgs.length > 0) errors[field] = msgs[0]
    }
    return { step: 'datos', errors }
  }

  const { dni, nombre, apellidos, telefono, fecha_nacimiento, direccion, lat, lng } = parse.data

  // Primera línea de defensa: verificar DNI no duplicado antes de enviar OTP
  const { data: existente } = await getClienteByDni(dni)
  if (existente) {
    return { step: 'datos', errors: { dni: 'Este DNI ya tiene una cuenta. Inicia sesión.' } }
  }

  // Un teléfono = una cuenta (constraint clientes_telefono_unique): con duplicados,
  // el reconocimiento del webhook por teléfono se rompe para ambas cuentas
  const { data: telefonoEnUso } = await getClienteByTelefono(telefono)
  if (telefonoEnUso) {
    return {
      step: 'datos',
      errors: { telefono: 'Este número ya tiene una cuenta. Inicia sesión con tu DNI.' },
    }
  }

  // Enviar OTP para verificar posesión del teléfono (sin clienteId: el cliente aún no existe)
  const { error: otpError } = await generarYEnviarCodigo(telefono)
  if (otpError) {
    return { step: 'datos', errors: { _: otpError } }
  }

  return {
    step: 'codigo',
    telefono,
    pendingData: {
      dni,
      nombre,
      apellidos,
      fecha_nacimiento: fecha_nacimiento ?? null,
      direccion,
      lat: lat ?? null,
      lng: lng ?? null,
    },
  }
}

// ─── Verificación de teléfono en el checkout (ADR-035) ─────────────────────────
// La tienda es pública: quien no llega con sesión WA del bot verifica su teléfono
// por OTP en el checkout. Verificar mint-ea la misma cookie `wa_session` que el
// bot, así el resto del flujo (crear pedido, prefills) no distingue el origen.

const telefonoLocalSchema = z
  .string()
  .trim()
  .regex(/^\d{9}$/)
  .transform((v) => `${PERU_PHONE_PREFIX}${v}`)

export async function solicitarCodigoCheckout(
  telefonoLocal: string
): Promise<{ data: null; error: string | null }> {
  const parse = telefonoLocalSchema.safeParse(telefonoLocal)
  if (!parse.success) return { data: null, error: 'Ingresa tu número de 9 dígitos.' }
  const telefono = parse.data

  // Si el teléfono pertenece a un cliente registrado, el OTP queda ligado a su cuenta
  const { data: cliente } = await getClienteByTelefono(telefono)
  return generarYEnviarCodigo(telefono, cliente?.id ?? null)
}

export async function verificarCodigoCheckout(
  telefonoLocal: string,
  codigo: string
): Promise<{ data: null; error: string | null }> {
  const parse = telefonoLocalSchema.safeParse(telefonoLocal)
  if (!parse.success) return { data: null, error: 'Ingresa tu número de 9 dígitos.' }
  const telefono = parse.data

  const codigoLimpio = codigo.trim()
  if (!codigoLimpio) return { data: null, error: 'Ingresa el código.' }

  const { ok, error: verError } = await verificarCodigo(telefono, codigoLimpio)
  if (!ok) return { data: null, error: verError ?? 'Código incorrecto.' }

  // Teléfono verificado → misma sesión que emite el bot. Si el número tiene cuenta,
  // la sesión sale ascendida (posesión del teléfono = mismo factor que el login).
  const { data: cliente } = await getClienteByTelefono(telefono)
  const token = cliente
    ? await signWaSession(telefono, cliente.id, cliente.dni)
    : await signWaSession(telefono)

  const cookieStore = await cookies()
  cookieStore.set(WA_SESSION_COOKIE, token, { httpOnly: true, ...COOKIE_OPTIONS })
  cookieStore.set(WA_PHONE_COOKIE, telefono, { httpOnly: false, ...COOKIE_OPTIONS })

  return { data: null, error: null }
}
