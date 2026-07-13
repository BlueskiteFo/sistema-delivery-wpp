import 'server-only'
import { createSupabaseServiceClient } from '@/lib/supabase-service'
import { calcularDelivery, type ResultadoDelivery } from '@/lib/delivery'
import { LOCAL_LAT, LOCAL_LNG } from '@/lib/constants'

export type DeliveryResult = {
  data: ResultadoDelivery | null
  error: string | null
  mensajeFueraRango: string
}

export async function calcularCostoDelivery(lat: number, lng: number): Promise<DeliveryResult> {
  const supabase = createSupabaseServiceClient()

  const [configResult, zonasResult] = await Promise.all([
    supabase
      .from('config')
      .select('clave, valor')
      .in('clave', ['radio_maximo_km', 'mensaje_fuera_rango']),
    supabase.from('zonas_delivery').select('*').eq('activo', true),
  ])

  if (configResult.error || zonasResult.error) {
    return {
      data: null,
      error: 'Error al consultar configuración de delivery',
      mensajeFueraRango: '',
    }
  }

  const configMap = Object.fromEntries(
    (configResult.data ?? []).map((row) => [row.clave, row.valor])
  )

  const radioMaximoKm = parseFloat(configMap['radio_maximo_km'] ?? '10')
  const mensajeFueraRango =
    configMap['mensaje_fuera_rango'] ?? 'Lo sentimos, no llegamos a tu zona aún.'

  const resultado = calcularDelivery(
    lat,
    lng,
    zonasResult.data ?? [],
    radioMaximoKm,
    LOCAL_LAT,
    LOCAL_LNG
  )

  return { data: resultado, error: null, mensajeFueraRango }
}
