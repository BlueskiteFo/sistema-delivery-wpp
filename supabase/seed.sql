-- Seed Sistema de Delivery — MIGRATION.md §3.6
-- NO incluir 'whatsapp_destino' — obsoleto (ADR-015 original). Ver MIGRATION.md §6.4.
-- Plantillas de WhatsApp (msg_wa_*) NO van aquí: se crean por upsert desde
-- /dashboard/admin/mensajes; hasta entonces el código usa los defaults de src/lib/mensajes.ts.

insert into config (clave, valor, descripcion) values
  ('radio_maximo_km', '10', 'Radio máximo de delivery en km'),
  ('delivery_activo', 'true', 'Habilitar o deshabilitar el delivery'),
  ('mensaje_fuera_rango', 'Lo sentimos, por ahora no llegamos a tu zona. ¡Pronto llegaremos más lejos!', 'Mensaje fuera del radio'),
  ('local_lat', '-5.178', 'Latitud del local (fallback)'),
  ('local_lng', '-80.625', 'Longitud del local (fallback)'),
  ('numero_pagos', '+51XXXXXXXXX', 'Número Yape/Plin/transferencia del local (lo setea el cliente real)'),
  ('whatsapp_soporte', '+51XXXXXXXXX', 'WhatsApp de soporte/consultas humanas (editable desde admin)');

insert into categorias (nombre, slug, orden) values
  ('Porciones individuales', 'porciones', 1),
  ('Postres completos', 'completos', 2),
  ('Temporada', 'temporada', 3);

-- ⚠️ Precios de ejemplo — el cliente confirma los reales
insert into zonas_delivery (label, radio_min_km, radio_max_km, precio) values
  ('Zona 1 — Hasta 2 km', 0, 2, 3.00),
  ('Zona 2 — 2 a 5 km', 2, 5, 5.00),
  ('Zona 3 — 5 a 10 km', 5, 10, 8.00);

-- Productos migrados del sistema original (productos_rows.csv, 2026-06-11)
-- IDs generados automáticamente; imágenes de Unsplash (reemplazar con fotos reales en producción)
with cats as (
  select id, slug from categorias
)
insert into productos (nombre, descripcion, precio, stock, categoria_id, imagen_url, activo, visible)
values
  ('Porción de cheesecake',
   'Cheesecake cremoso con base de galleta y coulis de maracuyá',
   12.00, 15,
   (select id from cats where slug = 'porciones'),
   'https://images.unsplash.com/photo-1598963259292-a9d3e008ef48?w=600&q=80&auto=format&fit=crop',
   true, true),

  ('Porción de tres leches',
   'Bizcocho esponjoso bañado en tres leches con canela',
   10.00, 25,
   (select id from cats where slug = 'porciones'),
   'https://images.unsplash.com/photo-1673974798330-23e8f4c9ae05?w=600&q=80&auto=format&fit=crop',
   true, true),

  ('Porción de tarta de fresas',
   'Tarta casera con fresas frescas y crema chantilly',
   12.00, 20,
   (select id from cats where slug = 'porciones'),
   'https://images.unsplash.com/photo-1505976378723-9726b54e9bb9?w=600&q=80&auto=format&fit=crop',
   true, true),

  ('Mousse de chocolate',
   'Mousse aireado de chocolate bitter con decoración de cacao',
   11.00, 18,
   (select id from cats where slug = 'porciones'),
   'https://images.unsplash.com/photo-1518091128136-3b02100d789a?w=600&q=80&auto=format&fit=crop',
   true, true),

  ('Cheesecake entero',
   'Cheesecake completo de 24 cm, con coulis incluido',
   80.00, 5,
   (select id from cats where slug = 'completos'),
   'https://images.unsplash.com/photo-1621955511667-e2c316e4575d?w=600&q=80&auto=format&fit=crop',
   true, true),

  ('Tarta de fresas entera',
   'Tarta completa para 8-10 personas, ideal para celebraciones',
   85.00, 5,
   (select id from cats where slug = 'completos'),
   'https://images.unsplash.com/photo-1559553156-2e97137af16f?w=600&q=80&auto=format&fit=crop',
   true, true);
