-- Nueva columna para cantidades parciales en problema_stock
ALTER TABLE items_pedido
  ADD COLUMN cantidad_disponible integer
  CHECK (cantidad_disponible IS NULL OR cantidad_disponible >= 0);

COMMENT ON COLUMN items_pedido.cantidad_disponible IS
  'Cantidad disponible propuesta por el local en problema_stock. null = sin ajuste (stock completo); 0 = sin stock; >0 y < cantidad = parcial. Se limpia (null) al salir de problema_stock.';

-- items_con_stock queda reemplazado por cantidad_disponible (por línea, más preciso)
ALTER TABLE pedidos DROP COLUMN items_con_stock;
