'use client'

import { useEffect, useRef, useState } from 'react'

const ESTADOS_TERMINALES = new Set(['pendiente', 'entregado', 'cancelado'])

const MENSAJES: Record<string, { texto: string; icono: string }> = {
  recibido: { texto: 'Verificando tu pedido...', icono: '⏳' },
  esperando_pago: {
    texto: 'Revisa tu WhatsApp — te enviamos las instrucciones de pago',
    icono: '💬',
  },
  problema_stock: {
    texto: 'Estamos revisando la disponibilidad de tus productos',
    icono: '🔍',
  },
  pendiente: { texto: '¡Tu pedido está en camino!', icono: '🛵' },
  entregado: { texto: '¡Pedido entregado!', icono: '🍰' },
  cancelado: { texto: 'Pedido cancelado', icono: '❌' },
}

type Props = {
  pedidoId: string
  estadoInicial: string
  /** Motivo escrito por el local al cancelar — null si no aplica */
  motivoInicial?: string | null
}

export function ConfirmacionStatus({ pedidoId, estadoInicial, motivoInicial }: Props) {
  const [estado, setEstado] = useState(estadoInicial)
  const [motivo, setMotivo] = useState<string | null>(motivoInicial ?? null)
  const estadoRef = useRef(estadoInicial)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => {
    if (ESTADOS_TERMINALES.has(estadoRef.current)) return

    intervalRef.current = setInterval(async () => {
      try {
        const res = await fetch(`/api/pedidos/${pedidoId}/estado`)
        if (!res.ok) return
        const json: unknown = await res.json()
        if (
          json !== null &&
          typeof json === 'object' &&
          'data' in json &&
          json.data !== null &&
          typeof json.data === 'object' &&
          'estado' in json.data &&
          typeof json.data.estado === 'string'
        ) {
          const nuevoEstado = json.data.estado
          if (nuevoEstado !== estadoRef.current) {
            estadoRef.current = nuevoEstado
            setEstado(nuevoEstado)
            if ('motivo' in json.data && typeof json.data.motivo === 'string') {
              setMotivo(json.data.motivo)
            }
            if (ESTADOS_TERMINALES.has(nuevoEstado) && intervalRef.current) {
              clearInterval(intervalRef.current)
            }
          }
        }
      } catch {
        // silenciar — el usuario verá el estado actual y el polling reintentará
      }
    }, 5000)

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current)
    }
  }, [pedidoId])

  const info = MENSAJES[estado] ?? { texto: estado, icono: '📋' }
  const esTerminal = ESTADOS_TERMINALES.has(estado)

  return (
    <div className="bg-muted/40 flex flex-col items-center gap-2 rounded-lg border p-4 text-center text-sm">
      <p className="text-2xl">{info.icono}</p>
      <p className={esTerminal ? 'font-medium' : 'text-muted-foreground'}>{info.texto}</p>
      {estado === 'cancelado' && motivo && (
        <p className="text-muted-foreground text-xs">Motivo: {motivo}</p>
      )}
      {!esTerminal && (
        <p className="text-muted-foreground text-xs">Actualizando automáticamente...</p>
      )}
    </div>
  )
}
