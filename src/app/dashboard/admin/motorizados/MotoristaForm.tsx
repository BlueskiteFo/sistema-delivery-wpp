'use client'

import Link from 'next/link'
import { useActionState } from 'react'
import type { MotoristaFormState } from '@/actions/admin'

type Props = {
  action: (prevState: MotoristaFormState, formData: FormData) => Promise<MotoristaFormState>
  initialValues?: {
    nombre?: string
    telefono?: string
    tarifa?: number | null
  }
  submitLabel: string
}

export function MotoristaForm({ action, initialValues, submitLabel }: Props) {
  const [state, formAction, isPending] = useActionState(action, undefined)

  const val = (field: string, fallback = '') => state?.values?.[field] ?? fallback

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
        <label className="text-foreground text-sm font-medium" htmlFor="telefono">
          Teléfono
        </label>
        <input
          id="telefono"
          name="telefono"
          type="text"
          placeholder="+51900000000"
          defaultValue={val('telefono', initialValues?.telefono ?? '')}
          className="border-input bg-background text-foreground w-full rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:ring-ring focus:outline-none"
        />
        {state?.fieldErrors?.telefono?.map((e) => (
          <p key={e} className="text-destructive text-xs">
            {e}
          </p>
        ))}
      </div>

      <div className="space-y-1">
        <label className="text-foreground text-sm font-medium" htmlFor="tarifa">
          Tarifa (S/) <span className="text-muted-foreground font-normal">(opcional)</span>
        </label>
        <input
          id="tarifa"
          name="tarifa"
          type="number"
          step="0.01"
          min="0"
          placeholder="0.00"
          defaultValue={val('tarifa', initialValues?.tarifa?.toString() ?? '')}
          className="border-input bg-background text-foreground w-full rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:ring-ring focus:outline-none"
        />
        {state?.fieldErrors?.tarifa?.map((e) => (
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
          href="/dashboard/admin/motorizados"
          className="text-muted-foreground hover:text-foreground rounded-lg px-4 py-2 text-sm"
        >
          Cancelar
        </Link>
      </div>
    </form>
  )
}
