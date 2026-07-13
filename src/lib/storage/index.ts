import 'server-only'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { createSupabaseServiceClient } from '@/lib/supabase-service'

/**
 * Capa de abstracción para almacenamiento de archivos.
 *
 * Por qué existe:
 * - Aísla el código de negocio del proveedor de storage (hoy Supabase Storage).
 * - Si en el futuro se migra a S3, R2 o Cloudflare Images, solo se reescribe
 *   este archivo — no las Server Actions ni las API Routes que suben archivos.
 *
 * Convención:
 * - Retorno `{ data, error }` — operaciones que pueden fallar por red, permisos
 *   o tamaño se tratan como boundaries (igual que Server Actions).
 * - Buckets se pasan como string. Por convención, definirlos como constantes en
 *   `@/lib/constants` cuando un proyecto los use (ej: `AVATARS_BUCKET = 'avatars'`).
 */

export interface UploadResult {
  /** Ruta interna del archivo dentro del bucket */
  path: string
  /** URL pública (solo válida si el bucket es público) */
  publicUrl: string
}

export interface UploadOptions {
  contentType?: string
  /** Si `true`, sobrescribe un archivo existente en la misma ruta */
  upsert?: boolean
  /**
   * Usa el cliente service_role (bypassa RLS). Para buckets privados sin
   * policies operados solo por el servidor (ej. `comprobantes`).
   */
  admin?: boolean
}

/**
 * Sube un archivo al bucket especificado.
 *
 * @example
 * ```ts
 * const { data, error } = await uploadFile('avatars', `${userId}/profile.png`, file)
 * if (error) return { error }
 * await updateUser({ avatarUrl: data.publicUrl })
 * ```
 */
export async function uploadFile(
  bucket: string,
  path: string,
  file: File | Blob,
  options?: UploadOptions
): Promise<{ data: UploadResult | null; error: string | null }> {
  const supabase = options?.admin
    ? createSupabaseServiceClient()
    : await createSupabaseServerClient()

  const { error: uploadError } = await supabase.storage.from(bucket).upload(path, file, {
    contentType: options?.contentType,
    upsert: options?.upsert ?? false,
  })

  if (uploadError) {
    return { data: null, error: uploadError.message }
  }

  const {
    data: { publicUrl },
  } = supabase.storage.from(bucket).getPublicUrl(path)

  return { data: { path, publicUrl }, error: null }
}

/**
 * Devuelve la URL pública de un archivo.
 *
 * ⚠️ Solo aplica si el bucket está marcado como público en Supabase.
 * Para buckets privados, usar `createSignedUrl()`.
 */
export async function getPublicUrl(bucket: string, path: string): Promise<string> {
  const supabase = await createSupabaseServerClient()
  const {
    data: { publicUrl },
  } = supabase.storage.from(bucket).getPublicUrl(path)
  return publicUrl
}

/**
 * Crea una URL firmada con expiración para acceso temporal a archivos privados.
 *
 * @param expiresInSeconds Tiempo de validez en segundos (típicamente 60-3600)
 */
export async function createSignedUrl(
  bucket: string,
  path: string,
  expiresInSeconds: number,
  options?: { admin?: boolean }
): Promise<{ data: string | null; error: string | null }> {
  const supabase = options?.admin
    ? createSupabaseServiceClient()
    : await createSupabaseServerClient()
  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUrl(path, expiresInSeconds)

  if (error || !data) {
    return { data: null, error: error?.message ?? 'No se pudo crear URL firmada' }
  }

  return { data: data.signedUrl, error: null }
}

/**
 * Elimina un archivo del bucket.
 */
export async function deleteFile(bucket: string, path: string): Promise<{ error: string | null }> {
  const supabase = await createSupabaseServerClient()
  const { error } = await supabase.storage.from(bucket).remove([path])

  if (error) {
    return { error: error.message }
  }

  return { error: null }
}
