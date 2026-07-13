-- Registro/login de clientes por DNI
-- Tablas: clientes, direcciones, otp_codigos
-- Enlace: pedidos.cliente_id (nullable — preserva checkout invitado y pedidos históricos)
-- Decisiones: D1 (sesión 4h sin reloj 30d), D2 (OTP rate limiting DB-based),
--   §6.1-6.8 del diseño cerrado 2026-06-26.
-- Ley 29733: consentimiento_datos + consentimiento_at obligatorios en registro.
-- Ver: tasks/plans/registro-dni-ejecucion.md FASE 1

-- ─── clientes ─────────────────────────────────────────────────────────────────
-- El cliente pertenece a la MARCA, no a un local (§6.8).
-- Sin local_id / organization_id. ADR-028: piloto mono-tenant.
create table clientes (
  id                  uuid         primary key default gen_random_uuid(),
  dni                 text         not null,
  telefono            text         not null,
  nombre              text         not null,
  apellidos           text         not null,
  fecha_nacimiento    date,                                   -- nullable; campañas de cumpleaños (§6.4)
  consentimiento_datos boolean     not null default false,   -- Ley 29733 (§8)
  consentimiento_at   timestamptz,                           -- null hasta que da consentimiento explícito
  created_at          timestamptz  not null default now(),
  updated_at          timestamptz  not null default now(),
  constraint clientes_dni_unique    unique (dni),
  constraint clientes_dni_check     check (dni ~ '^\d{8}$'),          -- ADR-014: espejo del dniSchema
  constraint clientes_telefono_check check (telefono ~ '^\+51\d{9}$') -- ADR-014: espejo del phoneE164Schema
);

create trigger set_updated_at
  before update on public.clientes
  for each row
  execute function public.set_updated_at();

-- ─── direcciones ──────────────────────────────────────────────────────────────
-- Separada desde el inicio (§6.3): la UI del piloto usa una sola por cliente
-- (es_default = true), pero el modelo ya soporta varias sin migración futura.
create table direcciones (
  id          uuid           primary key default gen_random_uuid(),
  cliente_id  uuid           not null references clientes(id) on delete cascade,
  direccion   text           not null,
  lat         numeric(10,7),
  lng         numeric(10,7),
  es_default  boolean        not null default false,
  created_at  timestamptz    not null default now(),
  updated_at  timestamptz    not null default now()
);

create trigger set_updated_at
  before update on public.direcciones
  for each row
  execute function public.set_updated_at();

create index idx_direcciones_cliente_id on direcciones(cliente_id);

-- ─── otp_codigos ──────────────────────────────────────────────────────────────
-- Almacena códigos hasheados para verificación de teléfono.
-- Rate limiting D2 se implementa contando filas por telefono en ventana de tiempo
-- (NO se necesita tabla separada — el índice idx_otp_codigos_telefono soporta ese conteo).
-- cliente_id nullable: un OTP puede pedirse antes de existir la cuenta (registro).
create table otp_codigos (
  id          uuid         primary key default gen_random_uuid(),
  telefono    text         not null,
  cliente_id  uuid         references clientes(id) on delete cascade,  -- null en pre-registro
  codigo_hash text         not null,     -- NUNCA el código en claro; hash con sal del secreto server
  expira_at   timestamptz  not null,     -- created_at + 7 min (D2)
  intentos    int          not null default 0,
  usado_at    timestamptz,               -- null = aún válido (si no expiró y intentos < 5)
  created_at  timestamptz  not null default now(),
  constraint otp_codigos_intentos_check check (intentos >= 0)
);

create index idx_otp_codigos_telefono  on otp_codigos(telefono);
create index idx_otp_codigos_expira_at on otp_codigos(expira_at);  -- para limpieza periódica

-- ─── pedidos.cliente_id ────────────────────────────────────────────────────────
-- ON DELETE SET NULL: borrar un cliente no borra sus pedidos históricos.
-- NULL = pedido invitado (flujo anónimo conservado, §6.1/§6.2).
alter table pedidos
  add column cliente_id uuid references clientes(id) on delete set null;

create index idx_pedidos_cliente_id on pedidos(cliente_id);

-- ─── RLS ───────────────────────────────────────────────────────────────────────
-- Acceso exclusivo por service_role. Todo pasa por Server Actions / API Routes
-- con createSupabaseServiceClient(). RLS es defense-in-depth.
-- Patrón: igual que motorizados en 20260611100000_init_delivery_system.sql.

alter table clientes enable row level security;
create policy "lectura_service_role"  on clientes for select using (auth.role() = 'service_role');
create policy "escritura_service_role" on clientes for all    using (auth.role() = 'service_role');

alter table direcciones enable row level security;
create policy "lectura_service_role"  on direcciones for select using (auth.role() = 'service_role');
create policy "escritura_service_role" on direcciones for all    using (auth.role() = 'service_role');

alter table otp_codigos enable row level security;
create policy "lectura_service_role"  on otp_codigos for select using (auth.role() = 'service_role');
create policy "escritura_service_role" on otp_codigos for all    using (auth.role() = 'service_role');
