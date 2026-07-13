import { z } from 'zod'

export const dniSchema = z
  .string()
  .trim()
  .regex(/^\d{8}$/, 'El DNI debe tener 8 dígitos numéricos')
