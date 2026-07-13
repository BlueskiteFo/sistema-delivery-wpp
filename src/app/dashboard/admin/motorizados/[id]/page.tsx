import Link from 'next/link'
import { notFound } from 'next/navigation'
import { createSupabaseServiceClient } from '@/lib/supabase-service'
import { actualizarMotoristaAction } from '@/actions/admin'
import { MotoristaForm } from '../MotoristaForm'

export default async function EditarMotoristaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = createSupabaseServiceClient()

  const { data: motorizado } = await supabase
    .from('motorizados')
    .select('id, nombre, telefono, tarifa')
    .eq('id', id)
    .single()

  if (!motorizado) notFound()

  const action = actualizarMotoristaAction.bind(null, id)

  return (
    <main className="bg-background min-h-screen p-6">
      <div className="mx-auto max-w-xl space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-foreground text-2xl font-bold">Editar motorizado</h1>
          <Link
            href="/dashboard/admin/motorizados"
            className="text-muted-foreground text-sm underline-offset-4 hover:underline"
          >
            ← Volver
          </Link>
        </div>

        <div className="bg-card border-border rounded-xl border p-6 shadow-sm">
          <MotoristaForm action={action} initialValues={motorizado} submitLabel="Guardar cambios" />
        </div>
      </div>
    </main>
  )
}
