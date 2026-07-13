import { describe, expect, it } from 'vitest'
import {
  currencyCodeSchema,
  dateOnlyIsoSchema,
  emailSchema,
  montoCentavosSchema,
  nombrePersonaSchema,
  phoneE164Schema,
  slugSchema,
} from './index'

describe('emailSchema', () => {
  it('normaliza a lowercase y trim', () => {
    expect(emailSchema.parse(' JUAN@Gmail.COM ')).toBe('juan@gmail.com')
  })
  it('rechaza email sin @', () => {
    expect(emailSchema.safeParse('no-email').success).toBe(false)
  })
  it('rechaza email demasiado largo (>254)', () => {
    const local = 'a'.repeat(250)
    expect(emailSchema.safeParse(`${local}@x.com`).success).toBe(false)
  })
})

describe('phoneE164Schema', () => {
  it('acepta E.164 válido', () => {
    expect(phoneE164Schema.parse('+51999888777')).toBe('+51999888777')
  })
  it('rechaza sin +', () => {
    expect(phoneE164Schema.safeParse('51999888777').success).toBe(false)
  })
  it('rechaza con espacios/guiones', () => {
    expect(phoneE164Schema.safeParse('+51 999-888-777').success).toBe(false)
  })
})

describe('nombrePersonaSchema', () => {
  it('colapsa espacios múltiples', () => {
    expect(nombrePersonaSchema.parse('  Juan   Carlos  ')).toBe('Juan Carlos')
  })
  it('rechaza string vacío', () => {
    expect(nombrePersonaSchema.safeParse('   ').success).toBe(false)
  })
  it('normaliza Unicode NFC (acentos)', () => {
    // 'é' como char compuesto (NFC) vs descompuesto (NFD) deben coincidir
    const nfd = 'José'
    expect(nombrePersonaSchema.parse(nfd)).toBe('José'.normalize('NFC'))
  })
})

describe('slugSchema', () => {
  it('acepta slug válido', () => {
    expect(slugSchema.parse('mi-slug-123')).toBe('mi-slug-123')
  })
  it('normaliza a lowercase', () => {
    expect(slugSchema.parse('MI-Slug')).toBe('mi-slug')
  })
  it('rechaza con guiones bajos', () => {
    expect(slugSchema.safeParse('mi_slug').success).toBe(false)
  })
  it('rechaza con espacios', () => {
    expect(slugSchema.safeParse('mi slug').success).toBe(false)
  })
})

describe('montoCentavosSchema', () => {
  it('acepta entero positivo', () => {
    expect(montoCentavosSchema.parse(1000)).toBe(1000)
  })
  it('acepta cero', () => {
    expect(montoCentavosSchema.parse(0)).toBe(0)
  })
  it('rechaza decimal', () => {
    expect(montoCentavosSchema.safeParse(99.5).success).toBe(false)
  })
  it('rechaza negativo', () => {
    expect(montoCentavosSchema.safeParse(-1).success).toBe(false)
  })
})

describe('dateOnlyIsoSchema', () => {
  it('acepta YYYY-MM-DD válida', () => {
    expect(dateOnlyIsoSchema.parse('2026-03-15')).toBe('2026-03-15')
  })
  it('rechaza formato no ISO', () => {
    expect(dateOnlyIsoSchema.safeParse('15/03/2026').success).toBe(false)
  })
  it('rechaza fecha inválida (mes 13)', () => {
    expect(dateOnlyIsoSchema.safeParse('2026-13-01').success).toBe(false)
  })
  it('rechaza fechas calendar-inválidas (Feb 30)', () => {
    // Date.parse acepta esto como Mar 2 — el round-trip check lo detecta
    expect(dateOnlyIsoSchema.safeParse('2026-02-30').success).toBe(false)
  })
  it('rechaza Feb 29 en año no-bisiesto', () => {
    expect(dateOnlyIsoSchema.safeParse('2025-02-29').success).toBe(false)
  })
})

describe('currencyCodeSchema', () => {
  it('normaliza a uppercase', () => {
    expect(currencyCodeSchema.parse('pen')).toBe('PEN')
  })
  it('rechaza código de longitud incorrecta', () => {
    expect(currencyCodeSchema.safeParse('PE').success).toBe(false)
    expect(currencyCodeSchema.safeParse('PENN').success).toBe(false)
  })
  it('rechaza con números', () => {
    expect(currencyCodeSchema.safeParse('PE1').success).toBe(false)
  })
})
