'use client'

import { useActionState } from 'react'
import { actualizarConfigAction } from '@/actions/admin'

type Tipo = 'text' | 'number' | 'textarea' | 'boolean'

function ConfigField({
  clave,
  valor,
  label,
  descripcion,
  tipo,
}: {
  clave: string
  valor: string
  label: string
  descripcion: string
  tipo: Tipo
}) {
  const action = actualizarConfigAction.bind(null, clave)
  const [state, formAction, isPending] = useActionState(action, undefined)

  return (
    <div className="bg-card border-border rounded-xl border p-4 shadow-sm">
      <div className="mb-3">
        <p className="text-card-foreground text-sm font-semibold">{label}</p>
        <p className="text-muted-foreground text-xs">{descripcion}</p>
      </div>

      <form action={formAction} className="flex flex-col gap-2 sm:flex-row sm:items-end">
        {tipo === 'textarea' ? (
          <textarea
            name="valor"
            rows={2}
            defaultValue={valor}
            className="border-input bg-background text-foreground min-w-0 flex-1 rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:ring-ring focus:outline-none"
          />
        ) : tipo === 'boolean' ? (
          <select
            name="valor"
            defaultValue={valor}
            className="border-input bg-background text-foreground w-full rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:ring-ring focus:outline-none sm:w-auto"
          >
            <option value="true">Sí (activo)</option>
            <option value="false">No (desactivado)</option>
          </select>
        ) : (
          <input
            name="valor"
            type={tipo === 'number' ? 'number' : 'text'}
            step={tipo === 'number' ? '0.1' : undefined}
            min={tipo === 'number' ? '0' : undefined}
            defaultValue={valor}
            className="border-input bg-background text-foreground min-w-0 flex-1 rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:ring-ring focus:outline-none"
          />
        )}

        <button
          type="submit"
          disabled={isPending}
          className="bg-foreground text-background shrink-0 rounded-lg px-4 py-2 text-sm font-medium hover:opacity-80 disabled:opacity-50"
        >
          {isPending ? 'Guardando...' : 'Guardar'}
        </button>
      </form>

      {state?.error && <p className="text-destructive mt-1 text-xs">{state.error}</p>}
      {state?.success && <p className="mt-1 text-xs text-green-600">✓ Guardado</p>}
    </div>
  )
}

export function ConfigAdmin({ config }: { config: Record<string, string> }) {
  return (
    <div className="space-y-4">
      <ConfigField
        clave="radio_maximo_km"
        valor={config['radio_maximo_km'] ?? '10'}
        label="Radio máximo de delivery (km)"
        descripcion="Distancia máxima desde el local hasta donde se realiza delivery."
        tipo="number"
      />
      <ConfigField
        clave="delivery_activo"
        valor={config['delivery_activo'] ?? 'true'}
        label="Delivery activo"
        descripcion="Habilita o deshabilita el delivery para nuevos pedidos."
        tipo="boolean"
      />
      <ConfigField
        clave="mensaje_fuera_rango"
        valor={config['mensaje_fuera_rango'] ?? ''}
        label="Mensaje fuera de rango"
        descripcion="Se muestra al cliente cuando su ubicación está fuera del radio de delivery."
        tipo="textarea"
      />
      <ConfigField
        clave="numero_pagos"
        valor={config['numero_pagos'] ?? ''}
        label="Número de pagos (Yape / Plin)"
        descripcion="Número que se envía al cliente en el WhatsApp de instrucciones de pago."
        tipo="text"
      />
      <ConfigField
        clave="whatsapp_soporte"
        valor={config['whatsapp_soporte'] ?? ''}
        label="WhatsApp de soporte y capturas"
        descripcion="Número WhatsApp del local donde los clientes envían su comprobante de pago y consultas. Formato: +51XXXXXXXXX"
        tipo="text"
      />
    </div>
  )
}
