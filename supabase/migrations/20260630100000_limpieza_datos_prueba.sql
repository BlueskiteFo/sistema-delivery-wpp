-- Limpieza de datos del smoke test previa al go-live.
-- items_pedido primero (FK → pedidos).
delete from public.items_pedido
  where pedido_id in (
    select id from public.pedidos where cliente_nombre ilike '%test%'
  );

delete from public.pedidos
  where cliente_nombre ilike '%test%';

delete from public.motorizados
  where nombre = 'Moto Test';

-- Renombrar producto de prueba (conservar fila, solo quitar el sufijo).
update public.productos
  set nombre = 'Torta de chocolate'
  where nombre = 'Torta de chocolate (test)';
