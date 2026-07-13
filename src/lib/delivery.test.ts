import { describe, it, expect } from 'vitest'
import { calcularDelivery, calcularDistanciaKm } from './delivery'
import type { Database } from '@/types/database'

type ZonaDelivery = Database['public']['Tables']['zonas_delivery']['Row']

// Coords del local de referencia
const LOCAL_LAT = -5.178
const LOCAL_LNG = -80.625

// Zona 1: 0–2 km → precio 5
// Zona 2: 2–5 km → precio 10
const zonas: ZonaDelivery[] = [
  {
    id: 'zona-centro',
    label: 'Zona Centro',
    radio_min_km: 0,
    radio_max_km: 2,
    precio: 5,
    activo: true,
    created_at: null,
  },
  {
    id: 'zona-periferica',
    label: 'Zona Periférica',
    radio_min_km: 2,
    radio_max_km: 5,
    precio: 10,
    activo: true,
    created_at: null,
  },
]

describe('calcularDistanciaKm', () => {
  it('retorna 0 para el mismo punto', () => {
    expect(calcularDistanciaKm(LOCAL_LAT, LOCAL_LNG, LOCAL_LAT, LOCAL_LNG)).toBe(0)
  })

  it('calcula ~1 km para un desplazamiento de 0.009° de latitud', () => {
    const dist = calcularDistanciaKm(LOCAL_LAT, LOCAL_LNG, LOCAL_LAT + 0.009, LOCAL_LNG)
    expect(dist).toBeCloseTo(1.0, 1)
  })
})

describe('calcularDelivery', () => {
  it('retorna precio de la zona correcta para un punto a ~1 km (Zona Centro)', () => {
    // LOCAL_LAT + 0.009° ≈ 1 km → dentro de Zona Centro (0–2 km)
    const result = calcularDelivery(
      LOCAL_LAT + 0.009,
      LOCAL_LNG,
      zonas,
      10,
      LOCAL_LAT,
      LOCAL_LNG
    )
    expect(result).not.toBeNull()
    expect(result!.precio).toBe(5)
    expect(result!.label).toBe('Zona Centro')
  })

  it('retorna precio de la zona correcta para un punto a ~4 km (Zona Periférica)', () => {
    // LOCAL_LAT + 0.036° ≈ 4 km → dentro de Zona Periférica (2–5 km)
    const result = calcularDelivery(
      LOCAL_LAT + 0.036,
      LOCAL_LNG,
      zonas,
      10,
      LOCAL_LAT,
      LOCAL_LNG
    )
    expect(result).not.toBeNull()
    expect(result!.precio).toBe(10)
    expect(result!.label).toBe('Zona Periférica')
  })

  it('retorna null cuando el punto está fuera del radio máximo', () => {
    // LOCAL_LAT + 0.135° ≈ 15 km → fuera del radio de 10 km
    const result = calcularDelivery(
      LOCAL_LAT + 0.135,
      LOCAL_LNG,
      zonas,
      10,
      LOCAL_LAT,
      LOCAL_LNG
    )
    expect(result).toBeNull()
  })

  it('retorna null si el punto cae en un gap entre zonas', () => {
    // Zonas con gap: Centro 0–2 km, Periférica 3–5 km
    const zonasConGap: ZonaDelivery[] = [
      { ...zonas[0], radio_max_km: 2 },
      { ...zonas[1], radio_min_km: 3 },
    ]
    // LOCAL_LAT + 0.0225° ≈ 2.5 km → cae en el gap (2–3 km) → null
    const result = calcularDelivery(
      LOCAL_LAT + 0.0225,
      LOCAL_LNG,
      zonasConGap,
      10,
      LOCAL_LAT,
      LOCAL_LNG
    )
    expect(result).toBeNull()
  })

  it('ignora zonas inactivas', () => {
    const zonasConInactiva: ZonaDelivery[] = [
      { ...zonas[0], activo: false }, // Centro inactiva
      zonas[1],                       // Periférica activa (2–5 km)
    ]
    // Punto a ~1 km → Centro inactiva, no cubre Periférica → null
    const result = calcularDelivery(
      LOCAL_LAT + 0.009,
      LOCAL_LNG,
      zonasConInactiva,
      10,
      LOCAL_LAT,
      LOCAL_LNG
    )
    expect(result).toBeNull()
  })
})
