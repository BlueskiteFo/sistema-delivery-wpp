'use client'

import Link from 'next/link'
import { useActionState } from 'react'
import type { ProductoFormState } from '@/actions/admin'

type Categoria = { id: string; nombre: string }

type Props = {
  action: (prevState: ProductoFormState, formData: FormData) => Promise<ProductoFormState>
  initialValues?: {
    nombre?: string
    descripcion?: string | null
    precio?: number
    categoria_id?: string | null
    imagen_url?: string | null
  }
  categorias: Categoria[]
  submitLabel: string
}

export function ProductoForm({ action, initialValues, categorias, submitLabel }: Props) {
  const [state, formAction, isPending] = useActionState(action, undefined)

  const val = (field: string, fallback = '') => state?.values?.[field] ?? fallback

  // key fuerza remount del select cuando state.values.categoria_id cambia,
  // garantizando que defaultValue se aplique con el valor correcto de useActionState
  // (que sí persiste entre form actions, a diferencia de useState)
  const categoriaKey = state?.values?.['categoria_id'] ?? initialValues?.categoria_id ?? '__init__'

  return (
    <form action={formAction} className="space-y-5">
      {state?.error && <p className="text-destructive text-sm">{state.error}</p>}

      <div className="space-y-1">
        <label className="text-foreground text-sm font-medium" htmlFor="nombre">
          Nombre
        </label>
        <input
          id="nombre"
          name="nombre"
          type="text"
          defaultValue={val('nombre', initialValues?.nombre ?? '')}
          className="border-input bg-background text-foreground w-full rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:ring-ring focus:outline-none"
        />
        {state?.fieldErrors?.nombre?.map((e) => (
          <p key={e} className="text-destructive text-xs">
            {e}
          </p>
        ))}
      </div>

      <div className="space-y-1">
        <label className="text-foreground text-sm font-medium" htmlFor="descripcion">
          Descripción <span className="text-muted-foreground font-normal">(opcional)</span>
        </label>
        <textarea
          id="descripcion"
          name="descripcion"
          rows={2}
          defaultValue={val('descripcion', initialValues?.descripcion ?? '')}
          className="border-input bg-background text-foreground w-full rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:ring-ring focus:outline-none"
        />
      </div>

      <div className="space-y-1">
        <label className="text-foreground text-sm font-medium" htmlFor="precio">
          Precio (S/)
        </label>
        <input
          id="precio"
          name="precio"
          type="number"
          step="0.01"
          min="0"
          defaultValue={val('precio', initialValues?.precio?.toString() ?? '')}
          className="border-input bg-background text-foreground w-full rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:ring-ring focus:outline-none"
        />
        {state?.fieldErrors?.precio?.map((e) => (
          <p key={e} className="text-destructive text-xs">
            {e}
          </p>
        ))}
      </div>

      <div className="space-y-1">
        <label className="text-foreground text-sm font-medium" htmlFor="categoria_id">
          Categoría <span className="text-muted-foreground font-normal">(opcional)</span>
        </label>
        <select
          key={categoriaKey}
          id="categoria_id"
          name="categoria_id"
          defaultValue={state?.values?.['categoria_id'] ?? initialValues?.categoria_id ?? ''}
          className="border-input bg-background text-foreground w-full rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:ring-ring focus:outline-none"
        >
          <option value="">Sin categoría</option>
          {categorias.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.nombre}
            </option>
          ))}
        </select>
        {state?.fieldErrors?.categoria_id?.map((e) => (
          <p key={e} className="text-destructive text-xs">
            {e}
          </p>
        ))}
      </div>

      <div className="space-y-1">
        <label className="text-foreground text-sm font-medium" htmlFor="imagen_url">
          URL de imagen <span className="text-muted-foreground font-normal">(opcional)</span>
        </label>
        <input
          id="imagen_url"
          name="imagen_url"
          type="text"
          placeholder="https://..."
          defaultValue={val('imagen_url', initialValues?.imagen_url ?? '')}
          className="border-input bg-background text-foreground w-full rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:ring-ring focus:outline-none"
        />
        {state?.fieldErrors?.imagen_url?.map((e) => (
          <p key={e} className="text-destructive text-xs">
            {e}
          </p>
        ))}
      </div>

      <div className="flex items-center gap-3 pt-2">
        <button
          type="submit"
          disabled={isPending}
          className="bg-foreground text-background rounded-lg px-4 py-2 text-sm font-medium hover:opacity-80 disabled:opacity-50"
        >
          {isPending ? 'Guardando...' : submitLabel}
        </button>
        <Link
          href="/dashboard/admin/productos"
          className="text-muted-foreground hover:text-foreground rounded-lg px-4 py-2 text-sm"
        >
          Cancelar
        </Link>
      </div>
    </form>
  )
}
