'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { toggleMotoristaActivo } from '@/actions/admin'

type Motorizado = {
  id: string
  nombre: string
  telefono: string
  tarifa: number | null
  activo: boolean
}

type Props = {
  motorizados: Motorizado[]
}

export function MotoristasAdmin({ motorizados }: Props) {
  const [toggling, setToggling] = useState<string | null>(null)
  const [lista, setLista] = useState(motorizados)

  async function handleToggle(id: string, activo: boolean) {
    setToggling(id)
    const { error } = await toggleMotoristaActivo(id, !activo)
    if (!error) {
      setLista((prev) => prev.map((m) => (m.id === id ? { ...m, activo: !activo } : m)))
    }
    setToggling(null)
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-foreground text-lg font-semibold">Motorizados</h2>
        <Button asChild size="sm">
          <Link href="/dashboard/admin/motorizados/nuevo">+ Nuevo</Link>
        </Button>
      </div>

      {lista.length === 0 && (
        <p className="text-muted-foreground text-sm">No hay motorizados registrados aún.</p>
      )}

      <div className="space-y-2">
        {lista.map((m) => (
          <div
            key={m.id}
            className="border-border bg-card flex items-center justify-between rounded-lg border p-4"
          >
            <div className="space-y-0.5">
              <p className="text-card-foreground font-medium">{m.nombre}</p>
              <p className="text-muted-foreground text-sm">{m.telefono}</p>
              {m.tarifa !== null && (
                <p className="text-muted-foreground text-xs">Tarifa: S/ {m.tarifa.toFixed(2)}</p>
              )}
            </div>

            <div className="flex items-center gap-2">
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                  m.activo ? 'bg-green-50 text-green-700' : 'bg-muted text-muted-foreground'
                }`}
              >
                {m.activo ? 'Activo' : 'Inactivo'}
              </span>
              <Button
                size="sm"
                variant="outline"
                disabled={toggling === m.id}
                onClick={() => handleToggle(m.id, m.activo)}
              >
                {m.activo ? 'Desactivar' : 'Activar'}
              </Button>
              <Button asChild size="sm" variant="outline">
                <Link href={`/dashboard/admin/motorizados/${m.id}`}>Editar</Link>
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
