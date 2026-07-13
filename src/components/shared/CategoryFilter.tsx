import Link from 'next/link'
import type { Database } from '@/types/database'

type Categoria = Database['public']['Tables']['categorias']['Row']

interface CategoryFilterProps {
  categorias: Categoria[]
  categoriaActual: string | null
  soloDisponibles: boolean
}

function buildHref(categoria?: string | null, soloDisponibles?: boolean) {
  const params = new URLSearchParams()
  if (categoria) params.set('categoria', categoria)
  if (soloDisponibles) params.set('solo_disponibles', '1')
  const qs = params.toString()
  return qs ? `/tienda?${qs}` : '/tienda'
}

export function CategoryFilter({
  categorias,
  categoriaActual,
  soloDisponibles,
}: CategoryFilterProps) {
  const base = 'rounded-full border px-4 py-1.5 text-sm transition-colors'
  const pill = 'border-foreground bg-foreground text-background'
  const pillInactivo = 'text-muted-foreground hover:border-foreground hover:text-foreground'

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        <Link
          href={buildHref(null, soloDisponibles)}
          className={`${base} ${!categoriaActual ? pill : pillInactivo}`}
        >
          Todas
        </Link>
        {categorias.map((cat) => (
          <Link
            key={cat.id}
            href={buildHref(cat.slug, soloDisponibles)}
            className={`${base} ${categoriaActual === cat.slug ? pill : pillInactivo}`}
          >
            {cat.nombre}
          </Link>
        ))}
      </div>
      <div className="flex gap-2">
        <Link
          href={buildHref(categoriaActual, false)}
          className={`${base} ${!soloDisponibles ? pill : pillInactivo}`}
        >
          Todos
        </Link>
        <Link
          href={buildHref(categoriaActual, true)}
          className={`${base} ${soloDisponibles ? pill : pillInactivo}`}
        >
          Solo disponibles
        </Link>
      </div>
    </div>
  )
}
