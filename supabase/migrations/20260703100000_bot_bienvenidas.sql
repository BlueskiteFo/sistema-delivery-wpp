-- Dedupe de la bienvenida del bot de WhatsApp (ADR-034).
-- Desde 2026-10-01 Meta cobra por mensaje TODOS los mensajes de servicio (la ventana
-- de 24 h deja de ser gratis). Hoy el bot responde con el link de la tienda a CADA
-- mensaje entrante ("gracias", "ok", etc.) — cada respuesta costará ~$0.02.
-- Esta tabla registra cuándo se envió la última bienvenida por teléfono: dentro de
-- la ventana de vigencia del link (4 h, igual al JWT de wa-session) el bot guarda
-- silencio en vez de reenviar.
-- Registro efímero de control (1 fila por teléfono, upsert) — no es dato analítico.

create table bot_bienvenidas (
  telefono          text         primary key,
  ultima_enviada_at timestamptz  not null default now(),
  created_at        timestamptz  not null default now(),
  updated_at        timestamptz  not null default now(),
  -- E.164 genérico (no solo +51): el número viene de Twilio, no de un form propio.
  constraint bot_bienvenidas_telefono_check check (telefono ~ '^\+\d{6,15}$')
);

create trigger set_updated_at
  before update on public.bot_bienvenidas
  for each row
  execute function public.set_updated_at();

-- RLS: acceso exclusivo por service_role (patrón de otp_codigos, ADR-031).
alter table bot_bienvenidas enable row level security;
create policy "lectura_service_role"  on bot_bienvenidas for select using (auth.role() = 'service_role');
create policy "escritura_service_role" on bot_bienvenidas for all    using (auth.role() = 'service_role');
