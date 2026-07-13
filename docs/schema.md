# Schema — Sistema de Delivery

> Documento vivo. Refleja el estado **esperado** de la DB. Fuente de verdad ejecutable:
> `supabase/migrations/20260611100000_init_delivery_system.sql` (schema consolidado) +
> `supabase/seed.sql`. Tras cualquier cambio: `pnpm db:types`.

## Estado: ✅ Aplicado (proyecto Supabase nuevo, 2026-06-11)

> ⚠️ **Desviación documentada del boilerplate (MIGRATION-PLAN.md §2.6):** el dinero usa
> `numeric(10,2)` en soles (ADR-023 del proyecto), **no** céntimos + `currency_code`
> (ADR-015 del boilerplate). Toda la lógica portada (recálculo de totales, delivery, UI)
> opera en soles decimales — convertir a céntimos habría tocado cada cálculo y violado
> la migración fiel. Mejora del boilerplate que SÍ se aplicó: triggers `set_updated_at`
> en `productos` y `config` (ADR-016 del boilerplate).

---

## Tablas del negocio

### `categorias`

| campo      | tipo        | notas                                          |
| ---------- | ----------- | ---------------------------------------------- |
| id         | uuid        | PK, default `gen_random_uuid()`                |
| nombre     | text        | not null, ej: "Categoría 1", "Categoría 2"     |
| slug       | text        | unique, lowercase, kebab-case                  |
| orden      | int         | para ordenar en el catálogo                    |
| activo     | boolean     | default true                                   |
| created_at | timestamptz | default `now()`                                |

---

### `productos`

| campo        | tipo          | notas                                                                                                                    |
| ------------ | ------------- | ------------------------------------------------------------------------------------------------------------------------ |
| id           | uuid          | PK, default `gen_random_uuid()`                                                                                          |
| nombre       | text          | not null                                                                                                                 |
| descripcion  | text          | nullable                                                                                                                 |
| precio       | numeric(10,2) | not null, en soles                                                                                                       |
| stock        | int           | not null, default 0 — **legacy**, no se usa como fuente de verdad; la disponibilidad se controla con `activo`            |
| categoria_id | uuid          | FK `categorias(id)` on delete set null                                                                                   |
| imagen_url   | text          | nullable, URL a Supabase Storage o externa                                                                               |
| activo       | boolean       | default true — disponibilidad de stock hoy. `false` = sin stock, aparece en catálogo pero no se puede agregar al carrito |
| visible      | boolean       | default true — visibilidad en catálogo. `false` = producto retirado permanentemente, no aparece para el cliente          |
| created_at   | timestamptz   | default `now()`                                                                                                          |
| updated_at   | timestamptz   | default `now()`                                                                                                          |

---

### `zonas_delivery`

| campo        | tipo          | notas                                        |
| ------------ | ------------- | -------------------------------------------- |
| id           | uuid          | PK, default `gen_random_uuid()`              |
| label        | text          | ej: "Zona 1 — Centro", "Zona 2 — Periférico" |
| radio_min_km | numeric(5,2)  | distancia mínima desde el local (inclusive)  |
| radio_max_km | numeric(5,2)  | distancia máxima desde el local (inclusive)  |
| precio       | numeric(10,2) | costo de delivery en soles                   |
| activo       | boolean       | default true                                 |
| created_at   | timestamptz   | default `now()`                              |

**Ejemplo de datos iniciales:**

- Zona 1: 0–2 km → S/ 3.00
- Zona 2: 2–5 km → S/ 5.00
- Zona 3: 5–10 km → S/ 8.00
- (fuera de 10 km = no delivery — controlado por `config.radio_maximo_km`)

---

### `config`

Tabla key-value para parámetros del negocio configurables sin tocar código.

| campo       | tipo        | notas                                    |
| ----------- | ----------- | ---------------------------------------- |
| clave       | text        | PK, ej: `radio_maximo_km`                |
| valor       | text        | siempre texto, parsear en app según tipo |
| descripcion | text        | para que el admin entienda qué es        |
| updated_at  | timestamptz | default `now()`                          |

**Claves iniciales (seed):**

| clave                 | valor default                             | descripcion                                                                                                                                                                                    |
| --------------------- | ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `radio_maximo_km`     | `10`                                      | Radio máximo de delivery en km                                                                                                                                                                 |
| `delivery_activo`     | `true`                                    | Habilitar/deshabilitar delivery                                                                                                                                                                |
| `whatsapp_destino`    | `+51XXXXXXXXX`                            | **[OBSOLETO — ADR-015]** Ya no se usa en el código. WhatsApp va al cliente via `cliente_telefono` del pedido.                                                                                  |
| `mensaje_fuera_rango` | `Lo sentimos, no llegamos a tu zona aún.` | Mensaje cuando el cliente está fuera del radio                                                                                                                                                 |
| `local_lat`           | `-5.178`                                  | Latitud del local (fallback si no está en env)                                                                                                                                                 |
| `local_lng`           | `-80.625`                                 | Longitud del local (fallback si no está en env)                                                                                                                                                |
| `numero_pagos`        | `+51XXXXXXXXX`                            | Número de Yape/Plin/Transferencia del local para recibir pagos. Se incluye en el WhatsApp de `confirmar-stock`. ✅ Insertado en DB por el cliente.                                             |
| `whatsapp_soporte`    | `+51XXXXXXXXX`                            | WhatsApp del local donde los clientes envían capturas de pago y consultas. Se fusiona en el mensaje digital de `confirmar-stock`. Editable desde admin/config. **Migration aplicada (MVP-6).** |

**Plantillas de mensajes de WhatsApp (post-MVP-7):** las 7 plantillas editables desde `dashboard/admin/mensajes` se guardan en `config` con prefijo `msg_wa_` (`msg_wa_landing`, `msg_wa_bienvenida`, `msg_wa_pago_digital`, `msg_wa_pago_contra_entrega`, `msg_wa_en_camino_digital`, `msg_wa_en_camino_contra_entrega`, `msg_wa_ajuste`). **No están en el seed** — se crean por `upsert` la primera vez que un empleado las edita; hasta entonces el código usa el `default` de `src/lib/mensajes.ts`.

---

### `pedidos`

| campo                      | tipo          | notas                                                                                                                                |
| -------------------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| id                         | uuid          | PK, default `gen_random_uuid()`                                                                                                      |
| cliente_nombre             | text          | not null                                                                                                                             |
| cliente_telefono           | text          | not null                                                                                                                             |
| cliente_direccion          | text          | not null, dirección legible                                                                                                          |
| lat                        | numeric(10,7) | latitud del punto de entrega                                                                                                         |
| lng                        | numeric(10,7) | longitud del punto de entrega                                                                                                        |
| subtotal                   | numeric(10,2) | suma de productos                                                                                                                    |
| costo_delivery             | numeric(10,2) | precio de la zona                                                                                                                    |
| total                      | numeric(10,2) | subtotal + costo_delivery                                                                                                            |
| metodo_pago                | text          | check in (`online`, `contra_entrega`)                                                                                                |
| estado                     | text          | check in (`recibido`, `esperando_pago`, `pendiente`, `pagado`, `entregado`, `cancelado`, `problema_stock`), default `recibido`       |
| culqi_charge_id            | text          | nullable, ID del cargo en Culqi                                                                                                      |
| notas                      | text          | nullable, notas del cliente                                                                                                          |
| created_at                 | timestamptz   | default `now()`                                                                                                                      |
| entregado_at               | timestamptz   | nullable, timestamp cuando se marcó entregado                                                                                        |
| ~~items_con_stock~~        | ~~jsonb~~     | **ELIMINADA** — reemplazada por `items_pedido.cantidad_disponible` (migración 20260612100000)                                        |
| mensaje_stock              | text          | nullable, mensaje del empleado al cliente cuando hay problema de stock                                                               |
| problema_stock_at          | timestamptz   | nullable, timestamp cuando el pedido entró a `problema_stock` — usado para auto-cancelar tras 2h sin respuesta                       |
| motorizado_id              | uuid          | nullable, FK `motorizados(id)` ON DELETE SET NULL — se asigna al marcar como entregado (MVP-6)                                       |
| esperando_pago_at          | timestamptz   | nullable, timestamp cuando el pedido entró a `esperando_pago` (solo flujo digital) — para análisis de tiempos operativos             |
| pendiente_at               | timestamptz   | nullable, timestamp cuando el pedido entró a `pendiente` — para análisis de tiempos operativos                                       |
| cancelado_at               | timestamptz   | nullable, timestamp cuando el pedido fue cancelado — para análisis de tiempos operativos                                             |
| cliente_nombre_normalizado | text          | nullable, GENERATED ALWAYS AS `LOWER(unaccent_immutable(cliente_nombre))` — para deduplicar clientes en análisis sin afectar display |
| comprobante_url            | text          | nullable, path en bucket `comprobantes` de Supabase Storage — se guarda el pedido UUID como nombre de archivo (upsert) (MVP-8)       |
| comprobante_recibido_at    | timestamptz   | nullable, timestamp cuando el cliente subió el comprobante (MVP-8)                                                                   |

**Estados:**

- `recibido` → pedido creado en e-commerce, esperando confirmación de stock por el local
- `esperando_pago` → stock confirmado, esperando que el cliente envíe comprobante de pago
- `pendiente` → pago validado por el local, listo para preparar y entregar
- `pagado` → reservado para pago online vía Culqi (post-MVP)
- `entregado` → marcado como entregado por el empleado en el dashboard
- `cancelado` → cancelado por sin stock u otro motivo
- `problema_stock` → stock parcial detectado; cliente está ajustando su pedido en `/ajuste/[id]`

**SQL:** todo el estado final de `pedidos` (constraint de `estado` con los 7 valores,
default `recibido`, timestamps operativos, columnas de comprobante y motorizado, columna
generada `cliente_nombre_normalizado`, etc.) vive en la migración consolidada
`20260611100000_init_delivery_system.sql`. La tabla de arriba es la fuente de verdad legible;
esa migración es la fuente de verdad ejecutable. Este proyecto **no** tiene migraciones
incrementales separadas para estas columnas — el historial paso a paso del sistema original
se consolidó en ese único archivo. (La única migración posterior es
`20260612100000_cantidad_disponible_items.sql`, que añadió `items_pedido.cantidad_disponible`
y eliminó la antigua `items_con_stock jsonb`.)

> ⚠️ La publicación Realtime sobre `pedidos` quedó configurada pero **sin consumir**: el
> dashboard se actualiza por polling (`usePedidosPolling`, fetch cada 5s a
> `/api/dashboard/pedidos`), no por suscripción. Infra disponible si se adopta Realtime a futuro.

> 🔒 **RLS (migración `20260702100000`):** las policies `insercion_publica` de la migración
> inicial sobre `pedidos` e `items_pedido` fueron eliminadas — la inserción es exclusivamente
> vía API con `service_role` (default-deny para anon). Ver ADR-033.

---

### `productos` — columna `visible` + RLS (ADR-019)

`visible` controla si el producto aparece en el catálogo; la RLS filtra por `visible = true`,
**no** por `activo`. Separación de roles:

- `activo = false` → sin stock hoy: aparece en el catálogo con overlay "Sin stock".
- `visible = false` → retirado permanentemente: no aparece para el cliente (filtrado por RLS).

El SQL (columna, policy `lectura_publica`, índice `idx_productos_visible`) está en la migración
consolidada `20260611100000_init_delivery_system.sql`. Revertir la RLS a `activo` rompería el
catálogo en silencio — ver ADR-019 antes de tocarla.

---

---

### `motorizados` (MVP-6)

| campo      | tipo        | notas                                              |
| ---------- | ----------- | -------------------------------------------------- |
| id         | uuid        | PK, default `gen_random_uuid()`                    |
| nombre     | text        | not null                                           |
| telefono   | text        | not null, formato `+51XXXXXXXXX`                   |
| tarifa     | numeric     | nullable — pendiente de definir lógica con cliente |
| activo     | boolean     | not null, default true                             |
| created_at | timestamptz | default `now()`                                    |

**RLS:** todas las operaciones requieren `service_role` (acceso solo desde el server).

**SQL:** la tabla `motorizados` con sus policies `service_role` e índices, más la FK
`pedidos.motorizado_id` (`ON DELETE SET NULL`), están en la migración consolidada
`20260611100000_init_delivery_system.sql`.

---

### `items_pedido`

| campo                | tipo          | notas                                                                                                                                                              |
| -------------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| id                   | uuid          | PK, default `gen_random_uuid()`                                                                                                                                    |
| pedido_id            | uuid          | FK `pedidos(id)` on delete cascade                                                                                                                                 |
| producto_id          | uuid          | FK `productos(id)` on delete set null                                                                                                                              |
| nombre_producto      | text          | snapshot del nombre al momento del pedido                                                                                                                          |
| cantidad             | int           | not null — cantidad pedida originalmente por el cliente                                                                                                            |
| precio_unitario      | numeric(10,2) | snapshot del precio al momento del pedido                                                                                                                          |
| cantidad_disponible  | int, nullable | Propuesta del local en `problema_stock`. `null` = sin ajuste (stock completo). `0` = sin stock. `>0 y < cantidad` = parcial ("pediste `cantidad` → hay `cantidad_disponible`"). Se vuelve a `null` cuando el pedido sale de `problema_stock`. |

> Los campos `nombre_producto` y `precio_unitario` son snapshots deliberados.
> Si el negocio cambia el precio de un producto, los pedidos históricos no se alteran.

---

### `pedidos` — columna `cliente_id` (migración 20260626100000)

Columna añadida: `cliente_id uuid null references clientes(id) on delete set null`. NULL preserva pedidos históricos y el flujo anónimo. Solo se setea cuando la sesión `wa_session` está ascendida (payload tiene `cliente_id`). Ver ADR-031.

---

### `clientes` (migración 20260626100000)

| campo              | tipo        | notas                                                                 |
| ------------------ | ----------- | --------------------------------------------------------------------- |
| id                 | uuid        | PK, default `gen_random_uuid()`                                       |
| dni                | text        | unique, not null, 8 dígitos (validado con `dniSchema` en app)         |
| telefono           | text        | not null, **unique** (migración 20260702120000 — un teléfono = una cuenta; el webhook reconoce por teléfono), formato `+51XXXXXXXXX` |
| nombre             | text        | not null                                                              |
| apellidos          | text        | not null                                                              |
| fecha_nacimiento   | date        | null                                                                  |
| consentimiento_datos | boolean   | not null, default false — Ley 29733                                   |
| consentimiento_at  | timestamptz | null, se setea con `now()` cuando `consentimiento_datos = true`       |
| created_at         | timestamptz | not null, default `now()`                                             |
| updated_at         | timestamptz | not null, default `now()` + trigger `set_updated_at`                  |

**RLS:** default-deny. Ninguna policy de lectura pública. Toda lectura/escritura vía `service_role` desde Server Actions. Ver ADR-031.

**Nivel:** tabla a nivel de **marca** (sin `local_id` ni `organization_id`). El cliente pertenece a la marca, no a un local específico. Base para multi-sucursal sin migración de datos.

---

### `direcciones` (migración 20260626100000)

| campo      | tipo          | notas                                                  |
| ---------- | ------------- | ------------------------------------------------------ |
| id         | uuid          | PK, default `gen_random_uuid()`                        |
| cliente_id | uuid          | not null, FK `clientes(id)` on delete cascade          |
| direccion  | text          | not null                                               |
| lat        | numeric(10,7) | null                                                   |
| lng        | numeric(10,7) | null                                                   |
| es_default | boolean       | not null, default false                                |
| created_at | timestamptz   | not null, default `now()`                              |
| updated_at | timestamptz   | not null, default `now()` + trigger `set_updated_at`   |

**RLS:** default-deny, igual que `clientes`. Separada desde el inicio para soportar múltiples direcciones en el futuro sin migración.

---

### `otp_codigos` (migración 20260626100000 + RPCs en 20260626200000)

| campo      | tipo        | notas                                                                            |
| ---------- | ----------- | -------------------------------------------------------------------------------- |
| id         | uuid        | PK, default `gen_random_uuid()`                                                  |
| telefono   | text        | not null — índice para rate limiting y búsqueda                                  |
| cliente_id | uuid        | null, FK `clientes(id)` — null para teléfonos no registrados                     |
| codigo_hash| text        | not null — hash con sal del secreto server; NUNCA en claro                       |
| expira_at  | timestamptz | not null — `created_at + 7 min`                                                  |
| intentos   | int         | not null, default 0                                                              |
| usado_at   | timestamptz | null — se setea al verificar con éxito; código muere después                     |
| created_at | timestamptz | not null, default `now()`                                                        |

**Doble función:** verificación OTP + rate limiting (conteo sobre esta tabla, sin tabla aparte). Índices en `telefono` y `expira_at`.

**RPCs atómicos** (migración 20260626200000): `incrementar_otp_intentos(p_id)` e `invocar marcar_otp_usado(p_id)` — eliminan race conditions de read-modify-write (seguridad).

**RLS:** default-deny total. No legible desde el cliente anónimo. Ver D2 en ADR-031.

---

### `bot_bienvenidas` (migración 20260703100000)

| campo             | tipo        | notas                                                              |
| ----------------- | ----------- | ------------------------------------------------------------------ |
| telefono          | text        | PK — E.164 genérico (`^\+\d{6,15}$`; viene de Twilio, no de forms) |
| ultima_enviada_at | timestamptz | not null, default `now()` — se upserta en cada bienvenida enviada  |
| created_at        | timestamptz | not null, default `now()`                                          |
| updated_at        | timestamptz | not null, default `now()` + trigger `set_updated_at`               |

**Función:** dedupe de la bienvenida del bot (ADR-034). Si la última bienvenida a un
teléfono tiene <4 h (= vigencia del JWT `wa_session`), el webhook responde TwiML vacío
— cero mensajes cobrables (desde 2026-10-01 Meta cobra cada mensaje de servicio).
Registro efímero de control: 1 fila por teléfono, no es dato analítico.

**RLS:** default-deny, solo `service_role` (patrón `otp_codigos`).

---

## Supabase Storage

### Bucket `comprobantes` (MVP-8)

| propiedad | valor               | notas                                                  |
| --------- | ------------------- | ------------------------------------------------------ |
| id/nombre | `comprobantes`      | bucket privado (`public = false`)                      |
| acceso    | solo `service_role` | RLS no permite acceso anon ni autenticado              |
| path      | `{pedido_id}`       | UUID del pedido como nombre de archivo, sin extensión  |
| upsert    | `true`              | cada upload sobreescribe — una sola captura por pedido |

**SQL de creación (incluido en la migración consolidada `20260611100000_init_delivery_system.sql`):**

```sql
INSERT INTO storage.buckets (id, name, public)
VALUES ('comprobantes', 'comprobantes', false)
ON CONFLICT (id) DO NOTHING;
```

> El bucket es privado. El `service_role` bypasea RLS — no se necesitan policies adicionales.
> Las signed URLs se generan con `createSignedUrl(path, 3600)` (válidas 1h).

---

## Notas de seguridad

- Las API Routes que leen o modifican `pedidos` deben usar `createSupabaseServerClient()` con `service_role` o la `anon_key` con RLS correctamente configurado.
- El webhook de Culqi (`/api/webhooks/culqi`) debe verificar la firma HMAC antes de procesar.
- El PIN del dashboard nunca se almacena en DB — solo en env var y en cookie httpOnly.
- `culqi_charge_id` se guarda para referencias/devoluciones futuras.

---

## Decisión: sin `organization_id`

Este proyecto es mono-tenant (un solo local). No aplica el patrón de multi-tenancy del boilerplate.
Si en el futuro se escala a múltiples locales, se agrega `organization_id` a `productos`, `pedidos` y `zonas_delivery` siguiendo el patrón del boilerplate (ver `decisions.md` ADR-003).


---

## Multi-tenancy (cuando se active)

Cuando un proyecto active multi-tenancy, agregar aquí las tablas core:

### `organizations`

| campo      | tipo        | notas                           |
| ---------- | ----------- | ------------------------------- |
| id         | uuid        | PK, default `gen_random_uuid()` |
| name       | text        | not null                        |
| slug       | text        | unique, kebab-case              |
| created_at | timestamptz | default `now()`                 |

### `organization_members`

| campo           | tipo                       | notas                                    |
| --------------- | -------------------------- | ---------------------------------------- |
| organization_id | uuid                       | FK `organizations(id)` on delete cascade |
| user_id         | uuid                       | FK `auth.users(id)` on delete cascade    |
| role            | text                       | `owner` \| `admin` \| `member`           |
| created_at      | timestamptz                | default `now()`                          |
| **PRIMARY KEY** | (organization_id, user_id) |                                          |

### Función helper `is_member_of`

```sql
create or replace function is_member_of(org_id uuid)
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from organization_members
    where organization_id = org_id and user_id = auth.uid()
  );
$$;
```

Para activar multi-tenancy en un proyecto, invocar al agente `schema-architect` con la instrucción "activar multi-tenancy del boilerplate".

---

---

## Checklist de integridad por tabla (obligatorio)

Toda nueva tabla en `supabase/migrations/` debe cumplir el siguiente checklist. El `schema-architect` lo aplica; code review humano lo verifica.

### Convenciones de nombrado (ADR-015)
- [ ] `snake_case` en tabla, columnas, índices, funciones, triggers.
- [ ] Sin abreviaturas oscuras (`usr` ❌, `user_id` ✅).
- [ ] Tablas singular o plural — coherente con el resto del schema; default plural (`pedidos`, `payments`).

### Tipos y constraints (ADR-014, ADR-015)
- [ ] PK: `uuid primary key default gen_random_uuid()` (o estrategia justificada en `schema.md`).
- [ ] Todo campo no opcional: `NOT NULL`.
- [ ] Strings con tamaño esperable: `varchar(N)` o `CHECK (length(col) <= N)`. Nada de `text` ilimitado para campos cortos.
- [ ] Emails: tipo `citext` + `CHECK` regex de formato.
- [ ] Money: `<campo>_cents integer NOT NULL CHECK (>= 0)` + `currency_code char(3) NOT NULL`. Cero floats.
- [ ] Booleans: nombre semántico (`is_*`, `has_*`, `requires_*`) + `NOT NULL DEFAULT false/true` explícito.
- [ ] Categóricos ≤5 valores: `CHECK (col in (...))` + Zod enum espejo.
- [ ] Categóricos >5 valores / con metadata: tabla lookup `dim_<nombre>` con FK.
- [ ] FK con `ON DELETE` explícito (`cascade`, `restrict`, `set null` según el caso).
- [ ] Cada constraint de Zod (length, regex, enum, range) tiene su espejo en DB (ADR-014).

### Timestamps + auditoría (ADR-016)
- [ ] `created_at timestamptz NOT NULL DEFAULT now()`.
- [ ] Si mutable: `updated_at timestamptz NOT NULL DEFAULT now()` + trigger `set_updated_at()`.
- [ ] Append-only documentado en `schema.md` si aplica.
- [ ] Soft-delete (`deleted_at`) solo si justificado en `schema.md`.

### Seguridad (RLS)
- [ ] `alter table X enable row level security;`.
- [ ] Al menos una policy para `select`. Policies separadas para `insert`, `update`, `delete` según el caso.
- [ ] Si multi-tenancy activo: `organization_id uuid NOT NULL references organizations(id) on delete cascade` + policy usando `is_member_of(organization_id)`.
- [ ] Operaciones admin (bypass RLS) solo desde server code con `SUPABASE_SERVICE_ROLE_KEY`. Webhooks externos con firma HMAC antes de procesar. Nunca exponer `service_role` con prefijo `NEXT_PUBLIC_`.

### Índices
- [ ] Índice en cada FK que se filtre con frecuencia.
- [ ] Índices únicos parciales (`CREATE UNIQUE INDEX ... WHERE deleted_at IS NULL`) cuando aplique.
- [ ] Documentar índices no obvios en `schema.md`.

### Después de aplicar la migration
- [ ] `pnpm db:types` para regenerar tipos.
- [ ] Actualizar `schema.md` con la nueva tabla (entrada completa siguiendo el template).
- [ ] Si hay queries de dominio reutilizadas (2+ callsites) → crear `src/lib/db/<dominio>.ts` (ver `src/lib/db/README.md`).
