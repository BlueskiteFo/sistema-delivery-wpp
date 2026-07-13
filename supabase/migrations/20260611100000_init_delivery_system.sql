-- Init Sistema de Delivery — schema consolidado desde MIGRATION.md §3.
-- Estado final del sistema original (todos los ALTERs por MVP ya aplicados,
-- SQL pendiente de MVP-8 incorporado). Desviación documentada del boilerplate:
-- dinero en numeric(10,2) soles, NO céntimos (ADR-023 original, MIGRATION-PLAN.md §2.6).
-- Mejora del boilerplate aplicada: triggers set_updated_at en tablas mutables (ADR-016).

-- ─── Extensión + función IMMUTABLE para normalizar nombres (ADR-023) ─────────
create extension if not exists unaccent;
create or replace function unaccent_immutable(text)
  returns text language sql immutable as $$ select unaccent($1) $$;

-- ─── categorias ───────────────────────────────────────────────────────────────
create table categorias (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  slug text unique not null,
  orden int default 0,
  activo boolean default true,
  created_at timestamptz default now()
);

-- ─── productos ────────────────────────────────────────────────────────────────
-- activo = stock disponible hoy (catálogo lo muestra con overlay "Sin stock")
-- visible = aparece en catálogo (RLS filtra por esto, NO por activo) — ADR-019
create table productos (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  descripcion text,
  precio numeric(10,2) not null check (precio > 0),     -- ADR-023
  stock int not null default 0,                          -- legacy, no es fuente de verdad
  categoria_id uuid references categorias(id) on delete set null,
  imagen_url text,
  activo boolean default true,
  visible boolean not null default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- ─── zonas_delivery ───────────────────────────────────────────────────────────
create table zonas_delivery (
  id uuid primary key default gen_random_uuid(),
  label text not null,
  radio_min_km numeric(5,2) not null default 0,
  radio_max_km numeric(5,2) not null,
  precio numeric(10,2) not null,
  activo boolean default true,
  created_at timestamptz default now(),
  check (radio_min_km < radio_max_km)                    -- ADR-023
);

-- ─── config (key-value, parámetros del negocio sin tocar código — ADR-011) ─────
create table config (
  clave text primary key,
  valor text not null,
  descripcion text,
  updated_at timestamptz default now()
);

-- ─── motorizados (MVP-6) ───────────────────────────────────────────────────────
create table motorizados (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  telefono text not null,                                -- +51XXXXXXXXX
  tarifa numeric,                                        -- lógica de pago pendiente con cliente
  activo boolean not null default true,
  created_at timestamptz default now()
);

-- ─── pedidos ──────────────────────────────────────────────────────────────────
create table pedidos (
  id uuid primary key default gen_random_uuid(),
  cliente_nombre text not null,
  cliente_telefono text not null,                        -- E.164 +51XXXXXXXXX (validado en app)
  cliente_direccion text not null,
  lat numeric(10,7),
  lng numeric(10,7),
  subtotal numeric(10,2) not null,
  costo_delivery numeric(10,2) not null default 0,
  total numeric(10,2) not null,
  metodo_pago text not null check (metodo_pago in ('online', 'contra_entrega')),
  estado text not null default 'recibido'
    check (estado in ('recibido','esperando_pago','pendiente','pagado','entregado','cancelado','problema_stock')),
  culqi_charge_id text,                                  -- reservado post-MVP
  notas text,
  created_at timestamptz default now(),
  entregado_at timestamptz,
  -- flujo problema_stock (ADR-016)
  items_con_stock jsonb,
  mensaje_stock text,
  problema_stock_at timestamptz,
  -- motorizado (MVP-6)
  motorizado_id uuid references motorizados(id) on delete set null,
  -- timestamps de transición para KPIs (ADR-023)
  esperando_pago_at timestamptz,
  pendiente_at timestamptz,
  cancelado_at timestamptz,
  -- análisis de clientes recurrentes (ADR-023) — agrupar por ESTA columna, no por cliente_nombre
  cliente_nombre_normalizado text generated always as (lower(unaccent_immutable(cliente_nombre))) stored,
  -- comprobante de pago (MVP-8, ADR-025)
  comprobante_url text,
  comprobante_recibido_at timestamptz
);

-- ─── items_pedido (snapshots de nombre/precio — ADR-010) ───────────────────────
create table items_pedido (
  id uuid primary key default gen_random_uuid(),
  pedido_id uuid not null references pedidos(id) on delete cascade,
  producto_id uuid references productos(id) on delete set null,
  nombre_producto text not null,                         -- snapshot
  cantidad int not null check (cantidad > 0),            -- ADR-023
  precio_unitario numeric(10,2) not null check (precio_unitario > 0)  -- snapshot, ADR-023
);

-- ─── Triggers updated_at (ADR-016 boilerplate — helper en baseline) ────────────
create trigger set_updated_at
  before update on public.productos
  for each row
  execute function public.set_updated_at();

create trigger set_updated_at
  before update on public.config
  for each row
  execute function public.set_updated_at();

-- ─── Índices ───────────────────────────────────────────────────────────────────
create index idx_pedidos_estado on pedidos(estado);
create index idx_pedidos_created_at on pedidos(created_at desc);
create index idx_pedidos_motorizado on pedidos(motorizado_id);
create index idx_pedidos_telefono on pedidos(cliente_telefono);                     -- ADR-023
create index idx_pedidos_nombre_normalizado on pedidos(cliente_nombre_normalizado); -- ADR-023
create index idx_items_pedido_pedido_id on items_pedido(pedido_id);
create index idx_productos_categoria on productos(categoria_id);
create index idx_productos_activo on productos(activo);
create index idx_productos_visible on productos(visible);
create index idx_motorizados_activo on motorizados(activo);

-- ─── RLS (ADR-012, ADR-019) ────────────────────────────────────────────────────
-- Catálogo: lectura pública
alter table categorias enable row level security;
create policy "lectura_publica" on categorias for select using (true);

alter table productos enable row level security;
create policy "lectura_publica" on productos for select using (visible = true); -- ADR-019: visible, NO activo

alter table zonas_delivery enable row level security;
create policy "lectura_publica" on zonas_delivery for select using (activo = true);

alter table config enable row level security;
create policy "lectura_publica" on config for select using (true);

-- Pedidos: INSERT público (checkout sin login), lectura/update solo service_role
alter table pedidos enable row level security;
create policy "insercion_publica" on pedidos for insert with check (true);
create policy "lectura_service_role" on pedidos for select using (auth.role() = 'service_role');
create policy "update_service_role" on pedidos for update using (auth.role() = 'service_role');

alter table items_pedido enable row level security;
create policy "insercion_publica" on items_pedido for insert with check (true);
create policy "lectura_service_role" on items_pedido for select using (auth.role() = 'service_role');

-- Motorizados: todo solo service_role (MVP-6)
alter table motorizados enable row level security;
create policy "lectura_service_role" on motorizados for select using (auth.role() = 'service_role');
create policy "escritura_service_role" on motorizados for all using (auth.role() = 'service_role');

-- ─── Realtime ──────────────────────────────────────────────────────────────────
alter publication supabase_realtime add table pedidos;

-- ─── Storage: bucket privado `comprobantes` (MVP-8, ADR-025) ───────────────────
-- Path = {pedido_id} (UUID, sin extensión); upsert sobrescribe. service_role
-- bypasea RLS — no necesita policies. Signed URLs con TTL 1h desde el dashboard.
insert into storage.buckets (id, name, public)
values ('comprobantes', 'comprobantes', false)
on conflict (id) do nothing;
