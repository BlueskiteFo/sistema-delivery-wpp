import Link from 'next/link'
import { createSupabaseServiceClient } from '@/lib/supabase-service'
import { crearProductoAction } from '@/actions/admin'
import { ProductoForm } from '../ProductoForm'

export default async function NuevoProductoPage() {
  const supabase = createSupabaseServiceClient()

  const { data: categorias } = await supabase
    .from('categorias')
    .select('id, nombre')
    .eq('activo', true)
    .order('orden')

  return (
    <main className="bg-background min-h-screen p-6">
      <div className="mx-auto max-w-xl space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-foreground text-2xl font-bold">Nuevo producto</h1>
          <Link
            href="/dashboard/admin/productos"
            className="text-muted-foreground text-sm underline-offset-4 hover:underline"
          >
            ← Volver
          </Link>
        </div>

        <div className="bg-card border-border rounded-xl border p-6 shadow-sm">
          <ProductoForm
            action={crearProductoAction}
            categorias={categorias ?? []}
            submitLabel="Crear producto"
          />
        </div>
      </div>
    </main>
  )
}
