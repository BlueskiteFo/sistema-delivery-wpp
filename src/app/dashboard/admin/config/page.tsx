import Link from 'next/link'
import { createSupabaseServiceClient } from '@/lib/supabase-service'
import { ConfigAdmin } from './ConfigAdmin'

const CLAVES_EDITABLES = [
  'radio_maximo_km',
  'delivery_activo',
  'mensaje_fuera_rango',
  'numero_pagos',
  'whatsapp_soporte',
]

export default async function ConfigAdminPage() {
  const supabase = createSupabaseServiceClient()

  const { data: rows } = await supabase
    .from('config')
    .select('clave, valor')
    .in('clave', CLAVES_EDITABLES)

  const config = Object.fromEntries((rows ?? []).map((r) => [r.clave, r.valor]))

  return (
    <main className="bg-background min-h-screen p-6">
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-foreground text-2xl font-bold">Configuración</h1>
          <Link
            href="/dashboard/admin"
            className="text-muted-foreground text-sm underline-offset-4 hover:underline"
          >
            ← Volver
          </Link>
        </div>

        <ConfigAdmin config={config} />
      </div>
    </main>
  )
}
