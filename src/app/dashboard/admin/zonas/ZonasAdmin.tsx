'use client'

import { useState, useActionState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { crearZonaAction, actualizarZonaAction, eliminarZona } from '@/actions/admin'

type Zona = {
  id: string
  label: string
  radio_min_km: number
  radio_max_km: number
  precio: number
  activo: boolean | null
}

function ZonaEditForm({ zona, onCancel }: { zona: Zona; onCancel: () => void }) {
  const action = actualizarZonaAction.bind(null, zona.id)
  const [state, formAction, isPending] = useActionState(action, undefined)

  return (
    <form action={formAction} className="space-y-3">
      {state?.error && <p className="text-destructive text-xs">{state.error}</p>}

      <div className="space-y-1">
        <label className="text-foreground text-xs font-medium">Etiqueta</label>
        <input
          name="label"
          type="text"
          defaultValue={state?.values?.['label'] ?? zona.label}
          className="border-input bg-background text-foreground w-full rounded-lg border px-3 py-1.5 text-sm focus:ring-2 focus:ring-ring focus:outline-none"
        />
        {state?.fieldErrors?.label?.map((e) => (
          <p key={e} className="text-destructive text-xs">
            {e}
          </p>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div className="space-y-1">
          <label className="text-foreground text-xs font-medium">Radio mín. (km)</label>
          <input
            name="radio_min_km"
            type="number"
            step="0.1"
            min="0"
            defaultValue={state?.values?.['radio_min_km'] ?? zona.radio_min_km}
            className="border-input bg-background text-foreground w-full rounded-lg border px-3 py-1.5 text-sm focus:ring-2 focus:ring-ring focus:outline-none"
          />
          {state?.fieldErrors?.radio_min_km?.map((e) => (
            <p key={e} className="text-destructive text-xs">
              {e}
            </p>
          ))}
        </div>
        <div className="space-y-1">
          <label className="text-foreground text-xs font-medium">Radio máx. (km)</label>
          <input
            name="radio_max_km"
            type="number"
            step="0.1"
            min="0"
            defaultValue={state?.values?.['radio_max_km'] ?? zona.radio_max_km}
            className="border-input bg-background text-foreground w-full rounded-lg border px-3 py-1.5 text-sm focus:ring-2 focus:ring-ring focus:outline-none"
          />
          {state?.fieldErrors?.radio_max_km?.map((e) => (
            <p key={e} className="text-destructive text-xs">
              {e}
            </p>
          ))}
        </div>
        <div className="space-y-1">
          <label className="text-foreground text-xs font-medium">Precio (S/)</label>
          <input
            name="precio"
            type="number"
            step="0.01"
            min="0"
            defaultValue={state?.values?.['precio'] ?? zona.precio}
            className="border-input bg-background text-foreground w-full rounded-lg border px-3 py-1.5 text-sm focus:ring-2 focus:ring-ring focus:outline-none"
          />
          {state?.fieldErrors?.precio?.map((e) => (
            <p key={e} className="text-destructive text-xs">
              {e}
            </p>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="submit"
          disabled={isPending}
          className="bg-foreground text-background rounded-lg px-3 py-1.5 text-xs font-medium hover:opacity-80 disabled:opacity-50"
        >
          {isPending ? 'Guardando...' : 'Guardar'}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="text-muted-foreground hover:text-foreground rounded-lg px-3 py-1.5 text-xs"
        >
          Cancelar
        </button>
      </div>
    </form>
  )
}

function NuevaZonaForm() {
  const [state, formAction, isPending] = useActionState(crearZonaAction, undefined)

  return (
    <div className="bg-card border-border rounded-xl border p-4 shadow-sm">
      <h2 className="text-foreground mb-3 text-sm font-semibold">Nueva zona</h2>
      <form action={formAction} className="space-y-3">
        {state?.error && <p className="text-destructive text-xs">{state.error}</p>}

        <div className="space-y-1">
          <label className="text-foreground text-xs font-medium">Etiqueta</label>
          <input
            name="label"
            type="text"
            placeholder="Ej: Zona 1 — Centro"
            defaultValue={state?.values?.['label'] ?? ''}
            className="border-input bg-background text-foreground w-full rounded-lg border px-3 py-1.5 text-sm focus:ring-2 focus:ring-ring focus:outline-none"
          />
          {state?.fieldErrors?.label?.map((e) => (
            <p key={e} className="text-destructive text-xs">
              {e}
            </p>
          ))}
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="space-y-1">
            <label className="text-foreground text-xs font-medium">Radio mín. (km)</label>
            <input
              name="radio_min_km"
              type="number"
              step="0.1"
              min="0"
              defaultValue={state?.values?.['radio_min_km'] ?? '0'}
              className="border-input bg-background text-foreground w-full rounded-lg border px-3 py-1.5 text-sm focus:ring-2 focus:ring-ring focus:outline-none"
            />
            {state?.fieldErrors?.radio_min_km?.map((e) => (
              <p key={e} className="text-destructive text-xs">
                {e}
              </p>
            ))}
          </div>
          <div className="space-y-1">
            <label className="text-foreground text-xs font-medium">Radio máx. (km)</label>
            <input
              name="radio_max_km"
              type="number"
              step="0.1"
              min="0"
              defaultValue={state?.values?.['radio_max_km'] ?? ''}
              className="border-input bg-background text-foreground w-full rounded-lg border px-3 py-1.5 text-sm focus:ring-2 focus:ring-ring focus:outline-none"
            />
            {state?.fieldErrors?.radio_max_km?.map((e) => (
              <p key={e} className="text-destructive text-xs">
                {e}
              </p>
            ))}
          </div>
          <div className="space-y-1">
            <label className="text-foreground text-xs font-medium">Precio (S/)</label>
            <input
              name="precio"
              type="number"
              step="0.01"
              min="0"
              defaultValue={state?.values?.['precio'] ?? ''}
              className="border-input bg-background text-foreground w-full rounded-lg border px-3 py-1.5 text-sm focus:ring-2 focus:ring-ring focus:outline-none"
            />
            {state?.fieldErrors?.precio?.map((e) => (
              <p key={e} className="text-destructive text-xs">
                {e}
              </p>
            ))}
          </div>
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="bg-foreground text-background rounded-lg px-3 py-1.5 text-sm font-medium hover:opacity-80 disabled:opacity-50"
        >
          {isPending ? 'Creando...' : '+ Crear zona'}
        </button>
      </form>
    </div>
  )
}

export function ZonasAdmin({ zonas }: { zonas: Zona[] }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [editingId, setEditingId] = useState<string | null>(null)
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  function handleEliminar(id: string) {
    setError(null)
    startTransition(async () => {
      const result = await eliminarZona(id)
      if (result.error) setError(result.error)
      else {
        setConfirmingDeleteId(null)
        router.refresh()
      }
    })
  }

  return (
    <div className="space-y-4">
      {error && <p className="text-destructive text-sm">{error}</p>}

      {zonas.length === 0 && (
        <p className="text-muted-foreground text-sm">Aún no hay zonas configuradas.</p>
      )}

      {zonas.length > 0 && (
        <ul className={`space-y-3 transition-opacity ${isPending ? 'opacity-60' : ''}`}>
          {zonas.map((zona) => (
            <li key={zona.id} className="bg-card border-border rounded-xl border p-4 shadow-sm">
              {editingId === zona.id ? (
                <ZonaEditForm zona={zona} onCancel={() => setEditingId(null)} />
              ) : (
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-card-foreground font-semibold">{zona.label}</p>
                    <p className="text-muted-foreground text-sm">
                      {zona.radio_min_km} – {zona.radio_max_km} km → S/ {zona.precio.toFixed(2)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      onClick={() => {
                        setConfirmingDeleteId(null)
                        setEditingId(zona.id)
                      }}
                      className="text-muted-foreground hover:text-foreground rounded px-2 py-1 text-xs underline-offset-4 hover:underline"
                    >
                      Editar
                    </button>
                    {confirmingDeleteId === zona.id ? (
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleEliminar(zona.id)}
                          disabled={isPending}
                          className="rounded px-2 py-1 text-xs font-medium text-red-600 hover:text-red-700"
                        >
                          Sí, eliminar
                        </button>
                        <button
                          onClick={() => setConfirmingDeleteId(null)}
                          className="text-muted-foreground hover:text-foreground rounded px-2 py-1 text-xs"
                        >
                          Cancelar
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => {
                          setEditingId(null)
                          setConfirmingDeleteId(zona.id)
                        }}
                        disabled={isPending}
                        className="text-muted-foreground rounded px-2 py-1 text-xs hover:text-red-600"
                      >
                        Eliminar
                      </button>
                    )}
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      <NuevaZonaForm />
    </div>
  )
}
