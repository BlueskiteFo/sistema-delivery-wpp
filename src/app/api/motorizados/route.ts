import { NextResponse } from 'next/server'
import { createSupabaseServiceClient } from '@/lib/supabase-service'

export async function GET() {
  const supabase = createSupabaseServiceClient()

  const { data, error } = await supabase
    .from('motorizados')
    .select('id, nombre, telefono, tarifa')
    .eq('activo', true)
    .order('nombre')

  if (error) {
    return NextResponse.json({ data: null, error: 'Error al obtener motorizados' }, { status: 500 })
  }

  return NextResponse.json({ data, error: null })
}
