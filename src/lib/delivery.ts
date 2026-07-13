import type { Database } from '@/types/database'

type ZonaDelivery = Database['public']['Tables']['zonas_delivery']['Row']

export type ResultadoDelivery = {
  precio: number
  label: string
  distanciaKm: number
}

const TIERRA_RADIO_KM = 6371

export function calcularDistanciaKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  return TIERRA_RADIO_KM * 2 * Math.asin(Math.sqrt(a))
}

// Retorna la zona que cubre la distancia, o null si está fuera del radio máximo.
// En caso de que el punto caiga exactamente en el límite entre zonas, se asigna
// la zona de menor precio (las zonas deben estar ordenadas por radio_max_km asc).
export function calcularDelivery(
  lat: number,
  lng: number,
  zonas: ZonaDelivery[],
  radioMaximoKm: number,
  localLat: number,
  localLng: number
): ResultadoDelivery | null {
  const distanciaKm = calcularDistanciaKm(lat, lng, localLat, localLng)

  if (distanciaKm > radioMaximoKm) return null

  const zonasActivas = [...zonas]
    .filter((z) => z.activo)
    .sort((a, b) => a.radio_max_km - b.radio_max_km)

  const zona = zonasActivas.find(
    (z) => distanciaKm >= z.radio_min_km && distanciaKm <= z.radio_max_km
  )

  if (!zona) return null

  return {
    precio: zona.precio,
    label: zona.label,
    distanciaKm: Math.round(distanciaKm * 100) / 100,
  }
}
