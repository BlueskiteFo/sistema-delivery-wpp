import Link from 'next/link'

export default function AdminPage() {
  return (
    <main className="bg-background min-h-screen p-6">
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-foreground text-2xl font-bold">Panel de administración</h1>
          <a
            href="/dashboard"
            className="text-muted-foreground text-sm underline-offset-4 hover:underline"
          >
            ← Dashboard
          </a>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Link
            href="/dashboard/admin/productos"
            className="bg-card border-border rounded-xl border p-6 shadow-sm transition-shadow hover:shadow-md"
          >
            <p className="text-card-foreground font-semibold">Productos</p>
            <p className="text-muted-foreground mt-1 text-sm">
              Crear, editar y gestionar disponibilidad
            </p>
          </Link>

          <Link
            href="/dashboard/admin/zonas"
            className="bg-card border-border rounded-xl border p-6 shadow-sm transition-shadow hover:shadow-md"
          >
            <p className="text-card-foreground font-semibold">Zonas de delivery</p>
            <p className="text-muted-foreground mt-1 text-sm">Configurar radios y precios</p>
          </Link>

          <Link
            href="/dashboard/admin/config"
            className="bg-card border-border rounded-xl border p-6 shadow-sm transition-shadow hover:shadow-md"
          >
            <p className="text-card-foreground font-semibold">Configuración</p>
            <p className="text-muted-foreground mt-1 text-sm">
              Radio máximo, delivery activo, mensajes
            </p>
          </Link>

          <Link
            href="/dashboard/admin/motorizados"
            className="bg-card border-border rounded-xl border p-6 shadow-sm transition-shadow hover:shadow-md"
          >
            <p className="text-card-foreground font-semibold">Motorizados</p>
            <p className="text-muted-foreground mt-1 text-sm">Gestionar repartidores activos</p>
          </Link>

          <Link
            href="/dashboard/admin/mensajes"
            className="bg-card border-border rounded-xl border p-6 shadow-sm transition-shadow hover:shadow-md"
          >
            <p className="text-card-foreground font-semibold">Mensajes de WhatsApp</p>
            <p className="text-muted-foreground mt-1 text-sm">
              Editar los textos automáticos al cliente
            </p>
          </Link>
        </div>
      </div>
    </main>
  )
}
