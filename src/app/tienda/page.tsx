import { createSupabaseServerClient } from '@/lib/supabase-server'
import { CategoryFilter } from '@/components/shared/CategoryFilter'
import { ProductCard } from '@/components/shared/ProductCard'

interface TiendaPageProps {
  searchParams: Promise<{ categoria?: string; solo_disponibles?: string }>
}

export default async function TiendaPage({ searchParams }: TiendaPageProps) {
  const { categoria, solo_disponibles } = await searchParams
  const soloDisponibles = solo_disponibles === '1'
  const supabase = await createSupabaseServerClient()

  const [{ data: categorias }, { data: todosProductos }] = await Promise.all([
    supabase.from('categorias').select('*').eq('activo', true).order('orden'),
    supabase.from('productos').select('*').order('activo', { ascending: false }).order('nombre'),
  ])

  const catSeleccionada = categorias?.find((c) => c.slug === categoria) ?? null

  const productos = (todosProductos ?? [])
    .filter((p) => !catSeleccionada || p.categoria_id === catSeleccionada.id)
    .filter((p) => !soloDisponibles || p.activo)

  return (
    <div className="flex flex-col gap-6">
      {categorias && categorias.length > 0 && (
        <CategoryFilter
          categorias={categorias}
          categoriaActual={categoria ?? null}
          soloDisponibles={soloDisponibles}
        />
      )}

      {productos.length === 0 ? (
        <p className="text-muted-foreground py-16 text-center">
          No hay productos disponibles en esta categoría.
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
          {productos.map((producto) => (
            <ProductCard key={producto.id} producto={producto} />
          ))}
        </div>
      )}
    </div>
  )
}
