import Link from 'next/link'
import { createSupabaseServiceClient } from '@/lib/supabase-service'
import { ProductosAdminList } from './ProductosAdminList'

export default async function ProductosAdminPage() {
  const supabase = createSupabaseServiceClient()

  const { data: productos } = await supabase
    .from('productos')
    .select(
      'id, nombre, descripcion, precio, activo, visible, imagen_url, categoria_id, categorias(nombre)'
    )
    .order('visible', { ascending: false })
    .order('nombre')

  return (
    <main className="bg-background min-h-screen p-6">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-foreground text-2xl font-bold">Productos</h1>
          <div className="flex items-center gap-4">
            <Link
              href="/dashboard/admin/productos/nuevo"
              className="bg-foreground text-background rounded-lg px-3 py-1.5 text-sm font-medium hover:opacity-80"
            >
              + Nuevo
            </Link>
            <Link
              href="/dashboard/admin"
              className="text-muted-foreground text-sm underline-offset-4 hover:underline"
            >
              ← Volver
            </Link>
          </div>
        </div>

        <ProductosAdminList
          productos={(productos ?? []) as Parameters<typeof ProductosAdminList>[0]['productos']}
        />
      </div>
    </main>
  )
}
