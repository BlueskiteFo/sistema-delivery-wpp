import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { calcularCostoDelivery } from '@/lib/services/delivery'

const querySchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
})

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl
  const parsed = querySchema.safeParse({
    lat: searchParams.get('lat'),
    lng: searchParams.get('lng'),
  })

  if (!parsed.success) {
    return NextResponse.json(
      { error: 'lat y lng son requeridos y deben ser números válidos' },
      { status: 400 }
    )
  }

  const { lat, lng } = parsed.data
  const { data, error, mensajeFueraRango } = await calcularCostoDelivery(lat, lng)

  if (error) {
    return NextResponse.json(
      { error: 'Error al consultar configuración de delivery' },
      { status: 500 }
    )
  }

  if (!data) {
    return NextResponse.json({ error: mensajeFueraRango }, { status: 422 })
  }

  return NextResponse.json({ data })
}
