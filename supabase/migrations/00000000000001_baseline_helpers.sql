-- Baseline helpers: extensiones y funciones genéricas que cualquier tabla
-- futura puede usar. Esta migration debe correr ANTES que cualquier otra
-- (de ahí el timestamp 00000000000001).
--
-- Si se aplican mejoras a estos helpers, hacerlo en migrations posteriores
-- (NUNCA editar esta para mantener idempotencia del historial).

-- ─── Extensions ─────────────────────────────────────────────────────────────

-- citext: case-insensitive text. Para emails, slugs, codes donde queremos
-- unicidad sin importar el casing del input.
create extension if not exists citext;

-- ─── Función: set_updated_at ────────────────────────────────────────────────
-- Trigger genérico para mantener updated_at en sincronía con cada UPDATE.
-- Uso (en migrations de tablas mutables):
--
--   create trigger set_updated_at
--   before update on public.<tabla>
--   for each row
--   execute function public.set_updated_at();
--
-- Ver ADR-016.

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

comment on function public.set_updated_at() is
  'Trigger genérico para actualizar updated_at en tablas mutables. Ver ADR-016.';
