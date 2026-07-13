import { createSupabaseServiceClient } from '@/lib/supabase-service'
import { MotoristasAdmin } from './MotoristasAdmin'

export default async function MotoristasPage() {
  const supabase = createSupabaseServiceClient()
  const { data: motorizados } = await supabase
    .from('motorizados')
    .select('id, nombre, telefono, tarifa, activo')
    .order('nombre')

  return (
    <main className="bg-background min-h-screen p-6">
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-foreground text-2xl font-bold">Motorizados</h1>
          <a
            href="/dashboard/admin"
            className="text-muted-foreground text-sm underline-offset-4 hover:underline"
          >
            ← Admin
          </a>
        </div>
        <MotoristasAdmin motorizados={motorizados ?? []} />
      </div>
    </main>
  )
}
