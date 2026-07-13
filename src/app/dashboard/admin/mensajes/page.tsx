import Link from 'next/link'
import { createSupabaseServiceClient } from '@/lib/supabase-service'
import { MENSAJES } from '@/lib/mensajes'
import { MensajesAdmin, type MensajeItem } from './MensajesAdmin'

export default async function MensajesAdminPage() {
  const supabase = createSupabaseServiceClient()
  const claves = MENSAJES.map((m) => m.clave)
  const { data: rows } = await supabase.from('config').select('clave, valor').in('clave', claves)
  const guardados = Object.fromEntries((rows ?? []).map((r) => [r.clave, r.valor]))

  const mensajes: MensajeItem[] = MENSAJES.map((def) => ({
    clave: def.clave,
    label: def.label,
    descripcion: def.descripcion,
    marcadores: def.marcadores,
    valor: guardados[def.clave]?.trim() || def.default,
  }))

  return (
    <main className="bg-background min-h-screen p-6">
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-foreground text-2xl font-bold">Mensajes de WhatsApp</h1>
          <Link
            href="/dashboard/admin"
            className="text-muted-foreground text-sm underline-offset-4 hover:underline"
          >
            ← Volver
          </Link>
        </div>

        <p className="text-muted-foreground text-sm">
          Edita los mensajes automáticos que se envían por WhatsApp. Los textos entre llaves como{' '}
          <code className="bg-muted rounded px-1">{'{nombre}'}</code> se reemplazan solos al enviar
          — no los borres.
        </p>

        <MensajesAdmin mensajes={mensajes} />
      </div>
    </main>
  )
}
