-- Endurecimiento RLS y permisos de funciones (auditoría 2026-07-02).
--
-- 1. `pedidos` e `items_pedido` se insertan EXCLUSIVAMENTE vía la API
--    (`/api/pedidos/crear`, `/api/pedidos/[id]/ajuste`) con service_role,
--    que bypassa RLS. Las policies `insercion_publica` (WITH CHECK true)
--    eran un remanente del diseño original y permitían INSERT directo por
--    PostgREST con la anon key, saltándose la validación de precios
--    (plan 01 go-live), el rate limiting (plan 02) y la validación Zod.
--
-- 2. Los RPCs atómicos de OTP (SECURITY DEFINER) solo los llama el servidor
--    (src/lib/db/otp.ts con service_role). Se revoca EXECUTE del grant
--    default a PUBLIC/anon/authenticated y se otorga explícito a service_role.

drop policy if exists "insercion_publica" on public.pedidos;
drop policy if exists "insercion_publica" on public.items_pedido;

revoke execute on function public.incrementar_otp_intentos(uuid) from public, anon, authenticated;
revoke execute on function public.marcar_otp_usado(uuid) from public, anon, authenticated;
grant execute on function public.incrementar_otp_intentos(uuid) to service_role;
grant execute on function public.marcar_otp_usado(uuid) to service_role;

-- 3. `rls_auto_enable` es una función de event trigger (creada fuera de las
--    migrations, directamente en la DB). No es invocable vía RPC en la
--    práctica, pero se revoca el EXECUTE default igual. Guard de existencia
--    para que esta migration también corra en una DB fresca que no la tenga.
do $$
begin
  if exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'rls_auto_enable'
  ) then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end $$;
