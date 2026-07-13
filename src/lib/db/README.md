# `lib/db/` — Queries de dominio

Esta carpeta es la **capa de acceso a datos** del proyecto. Centraliza queries por dominio
para que el resto del código (Server Actions, API Routes, Server Components) no toque
`supabase.from(...)` directamente.

## Por qué existe

- **Portabilidad**: si el día de mañana migras a Postgres directo (Neon, Render, RDS,
  self-hosted), reescribes las funciones de esta carpeta sin tocar la lógica de negocio.
- **DRY**: si tres páginas necesitan "listar organizaciones del usuario actual", la query
  vive en un solo lugar.
- **Testeo**: es más fácil mockear `getOrganizationBySlug(slug)` que toda una cadena de
  `supabase.from('organizations').select(...).eq(...)`.

## Cuándo crear un archivo aquí

Cuando una query del mismo dominio (misma tabla principal) se usa en **2 o más callsites**.
Antes de eso, está bien tenerla inline en la Server Action / route handler.

## Convención

Un archivo por dominio (entidad principal de la query):

```
src/lib/db/
├── README.md            ← este archivo
├── organizations.ts     ← queries sobre `organizations`
├── users.ts             ← queries sobre `users` / `auth.users`
└── invoices.ts          ← queries sobre `invoices`
```

Cada archivo exporta funciones que devuelven `{ data, error }` (igual que los boundaries
públicos), no `throw`. Las funciones reciben el cliente Supabase como argumento opcional
para facilitar el testing y permitir que el callsite decida usar `service_role` cuando
corresponda.

### Plantilla

```ts
// src/lib/db/organizations.ts
import 'server-only'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import type { Database } from '@/types/database'

type Organization = Database['public']['Tables']['organizations']['Row']

export async function getOrganizationBySlug(
  slug: string
): Promise<{ data: Organization | null; error: string | null }> {
  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase
    .from('organizations')
    .select('*')
    .eq('slug', slug)
    .maybeSingle()

  if (error) return { data: null, error: error.message }
  return { data, error: null }
}

export async function getUserOrganizations(
  userId: string
): Promise<{ data: Organization[]; error: string | null }> {
  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase
    .from('organization_members')
    .select('organization:organizations(*)')
    .eq('user_id', userId)

  if (error) return { data: [], error: error.message }
  return { data: data.map((m) => m.organization).filter(Boolean) as Organization[], error: null }
}
```

## Reglas

- **`import 'server-only'`** al inicio de cada archivo. Estas funciones nunca se usan
  desde el cliente.
- **`{ data, error }`** siempre. Nunca `throw` para errores esperados (no encontrado,
  permisos, etc.).
- **No exponer el cliente Supabase**: el callsite ve la función de dominio, no
  `.from(...)` ni `.eq(...)`.
- **Auth checks van afuera**: la query asume que el callsite ya validó identidad y
  permisos vía `requireUser()` y RLS. La query no decide políticas.
- **Si necesitas bypass de RLS** (operaciones admin), usa el cliente service explícitamente
  desde `@/lib/supabase-service` y deja claro en el nombre de la función:
  `adminListAllOrganizations()`.
