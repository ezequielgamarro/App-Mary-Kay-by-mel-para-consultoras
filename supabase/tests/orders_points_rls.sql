-- Pruebas de los puntos de los pedidos (register_order con puntos y fecha, set_order_points).
-- Se ejecutan DESPUÉS de aplicar la migración, dentro de una transacción que termina en
-- ROLLBACK: no deja datos. Usuarias de prueba: A = ...aaaa, B = ...bbbb.

begin;

insert into auth.users (id, instance_id, aud, role, email)
values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a@test.invalid'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'b@test.invalid');

insert into public.products (id, user_id, nombre, costo_centavos, precio_centavos, stock) values
  ('a0000000-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Crema', 100000, 600000, 2);

-- 1) Pedido con puntos y fecha propios; y otro sin nada (puntos null, fecha de hoy).
do $$
declare con uuid; sin uuid; p int; f date; p2 int; f2 date; hoy date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
begin
  set local role authenticated;
  perform set_config('request.jwt.claims', '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}', true);
  con := public.register_order(null, '[{"product_id":"a0000000-0000-0000-0000-000000000001","cantidad":1}]'::jsonb, 120, '2026-10-20');
  sin := public.register_order(null, '[{"product_id":"a0000000-0000-0000-0000-000000000001","cantidad":1}]'::jsonb);
  select puntos, pedido_el into p, f from public.orders where id = con;
  select puntos, pedido_el into p2, f2 from public.orders where id = sin;
  reset role;
  if p <> 120 or f <> '2026-10-20' then raise exception 'FALLA 1a: puntos/fecha no guardados (% %)', p, f; end if;
  if p2 is not null or f2 <> hoy then raise exception 'FALLA 1b: valores por defecto incorrectos'; end if;
end $$;

-- 2) Puntos negativos o enormes y fecha futura se rechazan sin dejar el pedido.
do $$
declare neg boolean := false; enorme boolean := false; futura boolean := false; total int;
begin
  set local role authenticated;
  perform set_config('request.jwt.claims', '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}', true);
  begin perform public.register_order(null, '[{"product_id":"a0000000-0000-0000-0000-000000000001","cantidad":1}]'::jsonb, -1);
  exception when sqlstate 'BP004' then neg := true; end;
  begin perform public.register_order(null, '[{"product_id":"a0000000-0000-0000-0000-000000000001","cantidad":1}]'::jsonb, 10000001);
  exception when sqlstate 'BP004' then enorme := true; end;
  begin perform public.register_order(null, '[{"product_id":"a0000000-0000-0000-0000-000000000001","cantidad":1}]'::jsonb, 5, '2999-01-01');
  exception when sqlstate 'BP004' then futura := true; end;
  select count(*) into total from public.orders;
  reset role;
  if not neg then raise exception 'FALLA 2a: aceptó puntos negativos'; end if;
  if not enorme then raise exception 'FALLA 2b: aceptó puntos enormes'; end if;
  if not futura then raise exception 'FALLA 2c: aceptó fecha futura'; end if;
  if total <> 2 then raise exception 'FALLA 2d: quedaron pedidos de más (%)', total; end if;
end $$;

-- 3) A corrige puntos y fecha de su pedido, en cualquier estado; null borra los puntos.
do $$
declare oid uuid; p int; f date; p_null int; cancelado_ok boolean;
begin
  select id into oid from public.orders where puntos is null limit 1;
  set local role authenticated;
  perform set_config('request.jwt.claims', '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}', true);
  perform public.set_order_points(oid, 80, '2026-10-05');
  select puntos, pedido_el into p, f from public.orders where id = oid;
  perform public.cancel_order(oid);
  perform public.set_order_points(oid, null);
  select puntos into p_null from public.orders where id = oid;
  select (estado = 'cancelado') into cancelado_ok from public.orders where id = oid;
  reset role;
  if p <> 80 or f <> '2026-10-05' then raise exception 'FALLA 3a: no corrigió (% %)', p, f; end if;
  if p_null is not null then raise exception 'FALLA 3b: no borró los puntos'; end if;
  if not cancelado_ok then raise exception 'FALLA 3c: cambió el estado'; end if;
end $$;

-- 4) B no puede tocar los puntos de A; el rechazo por permisos de anon también aplica.
do $$
declare oid uuid; ajeno boolean := false; anon_bloq boolean := false; sigue int;
begin
  select id into oid from public.orders where puntos = 120;
  set local role authenticated;
  perform set_config('request.jwt.claims', '{"sub":"bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb","role":"authenticated"}', true);
  begin perform public.set_order_points(oid, 1); exception when sqlstate 'BP003' then ajeno := true; end;
  reset role;
  set local role anon;
  begin perform public.set_order_points(oid, 1); exception when insufficient_privilege then anon_bloq := true; end;
  reset role;
  select puntos into sigue from public.orders where id = oid;
  if not ajeno then raise exception 'FALLA 4a: B tocó puntos de A'; end if;
  if not anon_bloq then raise exception 'FALLA 4b: anon ejecutó set_order_points'; end if;
  if sigue <> 120 then raise exception 'FALLA 4c: los puntos cambiaron'; end if;
end $$;

rollback;
