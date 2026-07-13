'use client'

import { useActionState } from 'react'
import { actualizarMensajeAction } from '@/actions/admin'

type Marcador = { nombre: string; descripcion: string }

export type MensajeItem = {
  clave: string
  label: string
  descripcion: string
  marcadores: Marcador[]
  valor: string
}

function MensajeField({ mensaje }: { mensaje: MensajeItem }) {
  const action = actualizarMensajeAction.bind(null, mensaje.clave)
  const [state, formAction, isPending] = useActionState(action, undefined)

  // Patrón key + defaultValue (Lección 014): tras un form action React resetea los
  // campos no controlados; leer de state.values preserva lo editado si hubo error.
  const valorActual = state?.values?.valor ?? mensaje.valor

  return (
    <div className="bg-card border-border rounded-xl border p-4 shadow-sm">
      <div className="mb-3">
        <p className="text-card-foreground text-sm font-semibold">{mensaje.label}</p>
        <p className="text-muted-foreground text-xs">{mensaje.descripcion}</p>
      </div>

      <form action={formAction} className="flex flex-col gap-2">
        <textarea
          key={valorActual}
          name="valor"
          rows={5}
          defaultValue={valorActual}
          className="border-input bg-background text-foreground min-w-0 rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:ring-ring focus:outline-none"
        />

        {mensaje.marcadores.length > 0 && (
          <div className="text-muted-foreground text-xs">
            <p className="font-medium">Marcadores disponibles (no los borres):</p>
            <ul className="mt-1 flex flex-col gap-0.5">
              {mensaje.marcadores.map((m) => (
                <li key={m.nombre}>
                  <code className="bg-muted text-foreground rounded px-1">{`{${m.nombre}}`}</code> —{' '}
                  {m.descripcion}
                </li>
              ))}
            </ul>
          </div>
        )}

        <button
          type="submit"
          disabled={isPending}
          className="bg-foreground text-background mt-1 self-start rounded-lg px-4 py-2 text-sm font-medium hover:opacity-80 disabled:opacity-50"
        >
          {isPending ? 'Guardando...' : 'Guardar'}
        </button>
      </form>

      {state?.error && <p className="text-destructive mt-1 text-xs">{state.error}</p>}
      {state?.success && <p className="mt-1 text-xs text-green-600">✓ Guardado</p>}
    </div>
  )
}

export function MensajesAdmin({ mensajes }: { mensajes: MensajeItem[] }) {
  return (
    <div className="space-y-4">
      {mensajes.map((m) => (
        <MensajeField key={m.clave} mensaje={m} />
      ))}
    </div>
  )
}
