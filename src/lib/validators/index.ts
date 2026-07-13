/**
 * Primitivas de validación reutilizables.
 *
 * Toda Server Action / API Route que reciba un email, teléfono, nombre, slug,
 * monto o fecha debe importar de aquí en lugar de re-implementar el schema.
 *
 * Cada primitiva:
 *  - Normaliza el input (trim, lowercase, NFC) cuando aplica.
 *  - Valida formato y rangos.
 *  - Devuelve mensajes de error en español (UI-ready).
 *
 * Para validators PE-específicos (DNI, RUC), ver skill `billing-peru` y
 * `src/lib/billing/validators/` cuando el módulo "Pagos Perú" esté activo.
 */

import { z } from 'zod'

// ─── Email (RFC + límite SMTP) ──────────────────────────────────────────────
export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email({ message: 'Ingresa un email válido.' })
  .max(254, { message: 'Email demasiado largo.' })

// ─── Teléfono internacional E.164 ───────────────────────────────────────────
// Formato: +<código país><número>, total 8-15 dígitos. Ej: +51999999999.
export const phoneE164Schema = z
  .string()
  .trim()
  .regex(/^\+[1-9]\d{7,14}$/, {
    message: 'Teléfono debe estar en formato internacional, ej. +51999999999.',
  })

// ─── Nombre de persona ──────────────────────────────────────────────────────
// Normaliza Unicode (NFC) y colapsa espacios múltiples.
export const nombrePersonaSchema = z
  .string()
  .trim()
  .min(1, { message: 'El nombre es obligatorio.' })
  .max(100, { message: 'Nombre demasiado largo.' })
  .transform((s) => s.normalize('NFC').replace(/\s+/g, ' '))

// ─── Slug kebab-case (URLs, identificadores públicos) ───────────────────────
export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, { message: 'El slug es obligatorio.' })
  .max(63, { message: 'Slug demasiado largo (máx 63).' })
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
    message: 'Slug debe ser kebab-case (a-z, 0-9, guiones).',
  })

// ─── Monto en céntimos (enteros, nunca floats para dinero) ──────────────────
export const montoCentavosSchema = z
  .number()
  .int({ message: 'El monto debe ser entero (céntimos).' })
  .nonnegative({ message: 'El monto no puede ser negativo.' })

// ─── Fecha YYYY-MM-DD (date-only, timezone-safe) ────────────────────────────
// Round-trip check: Date.parse acepta 'Feb 30' interpretándolo como 'Mar 2'.
// Comparar la fecha parseada con el string original detecta calendar-invalid.
export const dateOnlyIsoSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'Fecha debe estar en formato YYYY-MM-DD.',
  })
  .refine(
    (s) => {
      const d = new Date(`${s}T00:00:00Z`)
      return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s
    },
    { message: 'Fecha inválida (verifica día y mes).' }
  )

// ─── ISO currency code (ISO 4217: USD, PEN, EUR, etc.) ──────────────────────
export const currencyCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .length(3, { message: 'El código de moneda debe ser ISO 4217 (3 letras).' })
  .regex(/^[A-Z]{3}$/, { message: 'Código de moneda inválido.' })
