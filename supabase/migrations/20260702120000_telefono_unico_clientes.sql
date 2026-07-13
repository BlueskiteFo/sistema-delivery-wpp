-- Un teléfono = una cuenta.
-- Sin esta constraint, dos clientes podían compartir teléfono (el registro solo
-- validaba DNI). El reconocimiento del webhook (getClienteByTelefono + .maybeSingle())
-- falla con >1 fila → firma sesión anónima → AMBAS cuentas pierden el acceso
-- identificado en silencio.
-- Espejo en app (ADR-014): registrarClienteAction valida teléfono duplicado antes
-- de enviar el OTP, y traduce la violación de esta constraint a un mensaje claro.
-- Verificado antes de aplicar: 0 filas en clientes (datos de prueba limpiados 2026-06-30).

alter table public.clientes
  add constraint clientes_telefono_unique unique (telefono);
