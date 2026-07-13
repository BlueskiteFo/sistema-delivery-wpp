-- Idempotencia en creación de pedidos + motivo obligatorio al cancelar desde el dashboard.
--
-- 1. idempotency_key: el checkout genera una clave única por intento de compra. Si el
--    pedido se crea pero la respuesta no llega al navegador (conexión inestable), el
--    reintento del cliente envía la misma clave y el servidor devuelve el pedido ya
--    creado en vez de duplicarlo. Detectado en auditoría E2E 2026-07-12: un fallo de
--    red tras el POST produjo dos pedidos idénticos reales.
--    Nullable: pedidos creados por flujos sin clave (ajustes, versiones viejas) siguen
--    funcionando; UNIQUE en Postgres permite múltiples NULL.
--
-- 2. motivo_cancelacion: cuando el local cancela un pedido, el empleado debe escribir
--    un motivo (aunque sea corto). Se guarda para el historial y se incluye en el
--    WhatsApp de cancelación al cliente. Espejo DB de la validación Zod (3–300 chars,
--    Lección 014 — validación en 2 capas).

alter table pedidos
  add column idempotency_key uuid,
  add column motivo_cancelacion text
    constraint pedidos_motivo_cancelacion_check
    check (motivo_cancelacion is null or char_length(motivo_cancelacion) between 3 and 300);

create unique index pedidos_idempotency_key_key on pedidos (idempotency_key);
