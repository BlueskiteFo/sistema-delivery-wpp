import Link from 'next/link'
import { crearMotoristaAction } from '@/actions/admin'
import { MotoristaForm } from '../MotoristaForm'

export default function NuevoMotoristaPage() {
  return (
    <main className="bg-background min-h-screen p-6">
      <div className="mx-auto max-w-xl space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-foreground text-2xl font-bold">Nuevo motorizado</h1>
          <Link
            href="/dashboard/admin/motorizados"
            className="text-muted-foreground text-sm underline-offset-4 hover:underline"
          >
            ← Volver
          </Link>
        </div>

        <div className="bg-card border-border rounded-xl border p-6 shadow-sm">
          <MotoristaForm action={crearMotoristaAction} submitLabel="Crear motorizado" />
        </div>
      </div>
    </main>
  )
}
