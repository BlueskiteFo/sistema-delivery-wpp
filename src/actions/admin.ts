'use server'

import { z } from 'zod'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createSupabaseServiceClient } from '@/lib/supabase-service'
import { MENSAJES } from '@/lib/mensajes'

// ─── Schemas ───────────────────────────────────────────────────────────────────

const productoSchema = z.object({
  nombre: z.string().min(1, 'El nombre es requerido.'),
  descripcion: z.preprocess(
    (v) => (typeof v === 'string' && v.trim() === '' ? null : v),
    z.string().nullable()
  ),
  precio: z.coerce.number().positive('El precio debe ser mayor a 0.'),
  categoria_id: z.preprocess(
    (v) => (typeof v === 'string' && v.trim() === '' ? null : v),
    z.string().uuid('Categoría inválida.').nullable()
  ),
  imagen_url: z.preprocess(
    (v) => (typeof v === 'string' && v.trim() === '' ? null : v),
    z.string().url('La URL de la imagen no es válida.').nullable()
  ),
})

const zonaSchema = z.object({
  label: z.string().min(1, 'La etiqueta es requerida.'),
  radio_min_km: z.coerce.number().min(0, 'Debe ser 0 o mayor.'),
  radio_max_km: z.coerce.number().positive('Debe ser mayor a 0.'),
  precio: z.coerce.number().min(0, 'Debe ser 0 o mayor.'),
})

// ─── Types ─────────────────────────────────────────────────────────────────────

export type ProductoFormState =
  | {
      error?: string
      fieldErrors?: {
        nombre?: string[]
        descripcion?: string[]
        precio?: string[]
        categoria_id?: string[]
        imagen_url?: string[]
      }
      values?: Record<string, string>
    }
  | undefined

export type ZonaFormState =
  | {
      error?: string
      fieldErrors?: {
        label?: string[]
        radio_min_km?: string[]
        radio_max_km?: string[]
        precio?: string[]
      }
      values?: Record<string, string>
    }
  | undefined

export type ConfigFormState = { error?: string; success?: boolean } | undefined

export type MensajeFormState =
  | { error?: string; success?: boolean; values?: { valor: string } }
  | undefined

// ─── Productos — programáticas (Patrón B) ─────────────────────────────────────

export async function toggleProductoActivo(
  id: string,
  activo: boolean
): Promise<{ data: null; error: string | null }> {
  const supabase = createSupabaseServiceClient()
  const { error } = await supabase
    .from('productos')
    .update({ activo, updated_at: new Date().toISOString() })
    .eq('id', id)
  if (error) return { data: null, error: error.message }
  revalidatePath('/')
  revalidatePath('/dashboard/admin/productos')
  return { data: null, error: null }
}

export async function retirarProducto(id: string): Promise<{ data: null; error: string | null }> {
  const supabase = createSupabaseServiceClient()
  const { error } = await supabase
    .from('productos')
    .update({ visible: false, activo: false, updated_at: new Date().toISOString() })
    .eq('id', id)
  if (error) return { data: null, error: error.message }
  revalidatePath('/')
  revalidatePath('/dashboard/admin/productos')
  return { data: null, error: null }
}

// ─── Productos — formularios (Patrón A) ───────────────────────────────────────

export async function crearProductoAction(
  _prevState: ProductoFormState,
  formData: FormData
): Promise<ProductoFormState> {
  const raw = {
    nombre: formData.get('nombre'),
    descripcion: formData.get('descripcion'),
    precio: formData.get('precio'),
    categoria_id: formData.get('categoria_id'),
    imagen_url: formData.get('imagen_url'),
  }
  const parsed = productoSchema.safeParse(raw)
  if (!parsed.success) {
    return {
      fieldErrors: parsed.error.flatten().fieldErrors,
      values: Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, String(v ?? '')])),
    }
  }
  const supabase = createSupabaseServiceClient()
  const { error } = await supabase.from('productos').insert({ ...parsed.data, stock: 0 })
  if (error) return { error: 'No se pudo crear el producto. Intenta de nuevo.' }
  revalidatePath('/')
  revalidatePath('/dashboard/admin/productos')
  redirect('/dashboard/admin/productos')
}

export async function actualizarProductoAction(
  id: string,
  _prevState: ProductoFormState,
  formData: FormData
): Promise<ProductoFormState> {
  const raw = {
    nombre: formData.get('nombre'),
    descripcion: formData.get('descripcion'),
    precio: formData.get('precio'),
    categoria_id: formData.get('categoria_id'),
    imagen_url: formData.get('imagen_url'),
  }
  const parsed = productoSchema.safeParse(raw)
  if (!parsed.success) {
    return {
      fieldErrors: parsed.error.flatten().fieldErrors,
      values: Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, String(v ?? '')])),
    }
  }
  const supabase = createSupabaseServiceClient()
  const { error } = await supabase
    .from('productos')
    .update({ ...parsed.data, updated_at: new Date().toISOString() })
    .eq('id', id)
  if (error) return { error: 'No se pudo actualizar el producto. Intenta de nuevo.' }
  revalidatePath('/')
  revalidatePath('/dashboard/admin/productos')
  redirect('/dashboard/admin/productos')
}

// ─── Zonas — formularios (Patrón A) ───────────────────────────────────────────

export async function crearZonaAction(
  _prevState: ZonaFormState,
  formData: FormData
): Promise<ZonaFormState> {
  const raw = {
    label: formData.get('label'),
    radio_min_km: formData.get('radio_min_km'),
    radio_max_km: formData.get('radio_max_km'),
    precio: formData.get('precio'),
  }
  const parsed = zonaSchema.safeParse(raw)
  if (!parsed.success) {
    return {
      fieldErrors: parsed.error.flatten().fieldErrors,
      values: Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, String(v ?? '')])),
    }
  }
  const supabase = createSupabaseServiceClient()
  const { error } = await supabase.from('zonas_delivery').insert(parsed.data)
  if (error) return { error: 'No se pudo crear la zona. Intenta de nuevo.' }
  revalidatePath('/dashboard/admin/zonas')
  redirect('/dashboard/admin/zonas')
}

export async function actualizarZonaAction(
  id: string,
  _prevState: ZonaFormState,
  formData: FormData
): Promise<ZonaFormState> {
  const raw = {
    label: formData.get('label'),
    radio_min_km: formData.get('radio_min_km'),
    radio_max_km: formData.get('radio_max_km'),
    precio: formData.get('precio'),
  }
  const parsed = zonaSchema.safeParse(raw)
  if (!parsed.success) {
    return {
      fieldErrors: parsed.error.flatten().fieldErrors,
      values: Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, String(v ?? '')])),
    }
  }
  const supabase = createSupabaseServiceClient()
  const { error } = await supabase.from('zonas_delivery').update(parsed.data).eq('id', id)
  if (error) return { error: 'No se pudo actualizar la zona. Intenta de nuevo.' }
  revalidatePath('/dashboard/admin/zonas')
  redirect('/dashboard/admin/zonas')
}

export async function eliminarZona(id: string): Promise<{ data: null; error: string | null }> {
  const supabase = createSupabaseServiceClient()
  const { error } = await supabase.from('zonas_delivery').delete().eq('id', id)
  if (error) return { data: null, error: error.message }
  revalidatePath('/dashboard/admin/zonas')
  return { data: null, error: null }
}

// ─── Config (Patrón A) ─────────────────────────────────────────────────────────

// ─── Motorizados — schemas y types ────────────────────────────────────────────

const motoristaSchema = z.object({
  nombre: z.string().min(1, 'El nombre es requerido.'),
  telefono: z
    .string()
    .min(1, 'El teléfono es requerido.')
    .regex(/^\+\d{10,15}$/, 'Formato inválido. Usa +51XXXXXXXXX'),
  tarifa: z.preprocess(
    (v) => (typeof v === 'string' && v.trim() === '' ? null : v),
    z.coerce.number().positive('Debe ser mayor a 0.').nullable()
  ),
})

export type MotoristaFormState =
  | {
      error?: string
      fieldErrors?: {
        nombre?: string[]
        telefono?: string[]
        tarifa?: string[]
      }
      values?: Record<string, string>
    }
  | undefined

// ─── Motorizados — programáticas (Patrón B) ───────────────────────────────────

export async function toggleMotoristaActivo(
  id: string,
  activo: boolean
): Promise<{ data: null; error: string | null }> {
  const supabase = createSupabaseServiceClient()
  const { error } = await supabase.from('motorizados').update({ activo }).eq('id', id)
  if (error) return { data: null, error: error.message }
  revalidatePath('/dashboard/admin/motorizados')
  return { data: null, error: null }
}

// ─── Motorizados — formularios (Patrón A) ─────────────────────────────────────

export async function crearMotoristaAction(
  _prevState: MotoristaFormState,
  formData: FormData
): Promise<MotoristaFormState> {
  const raw = {
    nombre: formData.get('nombre'),
    telefono: formData.get('telefono'),
    tarifa: formData.get('tarifa'),
  }
  const parsed = motoristaSchema.safeParse(raw)
  if (!parsed.success) {
    return {
      fieldErrors: parsed.error.flatten().fieldErrors,
      values: Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, String(v ?? '')])),
    }
  }
  const supabase = createSupabaseServiceClient()
  const { error } = await supabase.from('motorizados').insert(parsed.data)
  if (error) return { error: 'No se pudo crear el motorizado. Intenta de nuevo.' }
  revalidatePath('/dashboard/admin/motorizados')
  redirect('/dashboard/admin/motorizados')
}

export async function actualizarMotoristaAction(
  id: string,
  _prevState: MotoristaFormState,
  formData: FormData
): Promise<MotoristaFormState> {
  const raw = {
    nombre: formData.get('nombre'),
    telefono: formData.get('telefono'),
    tarifa: formData.get('tarifa'),
  }
  const parsed = motoristaSchema.safeParse(raw)
  if (!parsed.success) {
    return {
      fieldErrors: parsed.error.flatten().fieldErrors,
      values: Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, String(v ?? '')])),
    }
  }
  const supabase = createSupabaseServiceClient()
  const { error } = await supabase.from('motorizados').update(parsed.data).eq('id', id)
  if (error) return { error: 'No se pudo actualizar el motorizado. Intenta de nuevo.' }
  revalidatePath('/dashboard/admin/motorizados')
  redirect('/dashboard/admin/motorizados')
}

// ─── Config (Patrón A) ─────────────────────────────────────────────────────────

const PHONE_REGEX = /^\+\d{10,15}$/

const CONFIG_SCHEMA_MAP: Partial<Record<string, z.ZodTypeAny>> = {
  radio_maximo_km: z.coerce
    .number({ invalid_type_error: 'Debe ser un número mayor a 0.' })
    .positive('Debe ser un número mayor a 0.')
    .transform(String),
  delivery_activo: z.enum(['true', 'false'], {
    message: 'Debe ser "true" o "false".',
  }),
  numero_pagos: z.string().regex(PHONE_REGEX, 'Formato inválido. Usa +51XXXXXXXXX'),
  whatsapp_soporte: z.union([
    z.literal(''),
    z.string().regex(PHONE_REGEX, 'Formato inválido. Usa +51XXXXXXXXX'),
  ]),
}

export async function actualizarConfigAction(
  clave: string,
  _prevState: ConfigFormState,
  formData: FormData
): Promise<ConfigFormState> {
  const valor = formData.get('valor')
  if (typeof valor !== 'string' || valor.trim() === '') {
    return { error: 'El valor no puede estar vacío.' }
  }

  const valorTrimmed = valor.trim()
  const schemaForKey = CONFIG_SCHEMA_MAP[clave]
  if (schemaForKey) {
    const r = schemaForKey.safeParse(valorTrimmed)
    if (!r.success) return { error: r.error.issues[0]?.message ?? 'Valor inválido.' }
    // r.data puede ser string transformado (ej: radio_maximo_km normaliza número a string)
    const valorFinal = typeof r.data === 'string' ? r.data : valorTrimmed
    const supabase = createSupabaseServiceClient()
    const { error } = await supabase
      .from('config')
      .update({ valor: valorFinal, updated_at: new Date().toISOString() })
      .eq('clave', clave)
    if (error) return { error: 'No se pudo guardar el cambio. Intenta de nuevo.' }
    revalidatePath('/dashboard/admin/config')
    return { success: true }
  }

  const supabase = createSupabaseServiceClient()
  const { error } = await supabase
    .from('config')
    .update({ valor: valorTrimmed, updated_at: new Date().toISOString() })
    .eq('clave', clave)
  if (error) return { error: 'No se pudo guardar el cambio. Intenta de nuevo.' }
  revalidatePath('/dashboard/admin/config')
  return { success: true }
}

// ─── Mensajes de WhatsApp (Patrón A) ──────────────────────────────────────────

export async function actualizarMensajeAction(
  clave: string,
  _prevState: MensajeFormState,
  formData: FormData
): Promise<MensajeFormState> {
  const valor = formData.get('valor')
  if (typeof valor !== 'string' || valor.trim() === '') {
    return { error: 'El mensaje no puede estar vacío.' }
  }

  const texto = valor.trim()
  const def = MENSAJES.find((m) => m.clave === clave)
  if (!def) return { error: 'Mensaje desconocido.', values: { valor: texto } }

  // Los marcadores obligatorios (ej. {link}) no se pueden quitar — sin ellos el mensaje queda roto.
  const faltantes = def.requeridos.filter((m) => !texto.includes(`{${m}}`))
  if (faltantes.length > 0) {
    return {
      error: `Faltan marcadores obligatorios: ${faltantes.map((m) => `{${m}}`).join(', ')}`,
      values: { valor: texto },
    }
  }

  const supabase = createSupabaseServiceClient()
  // upsert: la fila se crea la primera vez que se edita — no requiere seed previo.
  const { error } = await supabase
    .from('config')
    .upsert({ clave, valor: texto, updated_at: new Date().toISOString() }, { onConflict: 'clave' })
  if (error) {
    return { error: 'No se pudo guardar el mensaje. Intenta de nuevo.', values: { valor: texto } }
  }

  revalidatePath('/dashboard/admin/mensajes')
  return { success: true }
}
