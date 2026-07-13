import Link from 'next/link'
import { createSupabaseServiceClient } from '@/lib/supabase-service'
import { ZonasAdmin } from './ZonasAdmin'

export default async function ZonasAdminPage() {
  const supabase = createSupabaseServiceClient()

  const { data: zonas } = await supabase
    .from('zonas_delivery')
    .select('id, label, radio_min_km, radio_max_km, precio, activo')
    .order('radio_min_km')

  return (
    <main className="bg-background min-h-screen p-6">
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-foreground text-2xl font-bold">Zonas de delivery</h1>
          <Link
            href="/dashboard/admin"
            className="text-muted-foreground text-sm underline-offset-4 hover:underline"
          >
            ← Volver
          </Link>
        </div>

        <ZonasAdmin zonas={zonas ?? []} />
      </div>
    </main>
  )
}
