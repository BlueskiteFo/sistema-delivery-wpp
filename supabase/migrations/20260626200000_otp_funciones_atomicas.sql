-- Función atómica para incrementar intentos de un OTP.
-- Usa UPDATE columna-relativo (atómico en Postgres) en lugar de read-modify-write
-- desde la app (que tiene race condition bajo concurrencia).
-- Retorna el nuevo valor de intentos.
CREATE OR REPLACE FUNCTION public.incrementar_otp_intentos(p_id uuid)
RETURNS integer
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE public.otp_codigos
  SET intentos = intentos + 1
  WHERE id = p_id
  RETURNING intentos;
$$;

-- Función atómica para marcar un OTP como usado de forma condicional.
-- Solo actualiza si `usado_at IS NULL` (no fue ya reclamado).
-- Retorna true si lo marcó (primera reclamación), false si ya estaba usado.
CREATE OR REPLACE FUNCTION public.marcar_otp_usado(p_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  updated_count integer;
BEGIN
  UPDATE public.otp_codigos
  SET usado_at = now()
  WHERE id = p_id AND usado_at IS NULL;

  GET DIAGNOSTICS updated_count = ROW_COUNT;
  RETURN updated_count > 0;
END;
$$;
