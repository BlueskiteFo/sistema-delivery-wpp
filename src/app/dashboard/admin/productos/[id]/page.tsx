import Link from 'next/link'
import { notFound } from 'next/navigation'
import { createSupabaseServiceClient } from '@/lib/supabase-service'
import { actualizarProductoAction } from '@/actions/admin'
import { ProductoForm } from '../ProductoForm'

export default async function EditarProductoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = createSupabaseServiceClient()

  const [{ data: producto }, { data: categorias }] = await Promise.all([
    supabase.from('productos').select('*').eq('id', id).single(),
    supabase.from('categorias').select('id, nombre').eq('activo', true).order('orden'),
  ])

  if (!producto) notFound()

  const action = actualizarProductoAction.bind(null, id)

  return (
    <main className="bg-background min-h-screen p-6">
      <div className="mx-auto max-w-xl space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-foreground text-2xl font-bold">Editar producto</h1>
          <Link
            href="/dashboard/admin/productos"
            className="text-muted-foreground text-sm underline-offset-4 hover:underline"
          >
            ← Volver
          </Link>
        </div>

        <div className="bg-card border-border rounded-xl border p-6 shadow-sm">
          <ProductoForm
            action={action}
            initialValues={producto}
            categorias={categorias ?? []}
            submitLabel="Guardar cambios"
          />
        </div>
      </div>
    </main>
  )
}
