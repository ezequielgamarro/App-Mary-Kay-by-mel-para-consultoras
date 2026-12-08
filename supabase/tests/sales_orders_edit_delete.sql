-- Pruebas de borrar y editar ventas y de borrar pedidos (delete_sale, update_sale, delete_order).
-- Se ejecutan DESPUÉS de aplicar las migraciones, dentro de una transacción que
-- termina en ROLLBACK: no deja datos. Cada bloque lanza una excepción si falla.
-- Usuarias de prueba: A = ...aaaa, B = ...bbbb.
--
-- Nota: el trigger "sales_check_client" es diferido (se evalúa al COMMIT); en las pruebas
-- se fuerza con `set constraints all immediate` para verlo dentro de la transacción.

begin;

insert into auth.users (id, instance_id, aud, role, email)
values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a@test.invalid'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'b@test.invalid');

insert into public.clients (id, user_id, nombre) values
  ('c1c1c1c1-0000-0000-0000-00000000000a', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Clienta de A'),
  ('c1c1c1c1-0000-0000-0000-00000000000b', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Clienta de B');

insert into public.products (id, user_id, nombre, costo_centavos, precio_centavos, stock) values
  ('d1d1d1d1-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Crema A', 100000, 200000, 10),
  ('d1d1d1d1-0000-0000-0000-000000000002', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Labial A', 50000, 90000, 5);

-- 1) Borrar una venta activa devuelve el stock y borra sus cobros y productos vendidos.
do $$
declare sid uuid; stock_p1 int; n_items int; n_pagos int; n_ventas int;
begin
  set local role authenticated;
  perform set_config('request.jwt.claims', '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}', true);
  sid := public.register_sale('c1c1c1c1-0000-0000-0000-00000000000a', null, 'borrar-activa',
    '[{"product_id":"d1d1d1d1-0000-0000-0000-000000000001","cantidad":3,"precio_centavos":200000}]'::jsonb,
    '[{"monto_centavos":100000}]'::jsonb);
  perform public.delete_sale(sid);
  select stock into stock_p1 from public.products where id = 'd1d1d1d1-0000-0000-0000-000000000001';
  reset role;
  select count(*) into n_ventas from public.sales where id = sid;
  select count(*) into n_items from public.sale_items where sale_id = sid;
  select count(*) into n_pagos from public.payments where sale_id = sid;
  if stock_p1 <> 10 then raise exception 'FALLA 1a: stock = % (esperado 10)', stock_p1; end if;
  if n_ventas + n_items + n_pagos <> 0 then
    raise exception 'FALLA 1b: quedaron % ventas, % productos y % pagos', n_ventas, n_items, n_pagos;
  end if;
end $$;

-- 2) Borrar una venta anulada no devuelve el stock dos veces (y sus pagos se van con ella).
do $$
declare sid uuid; stock_p1 int; n_pagos int;
begin
  set local role authenticated;
  perform set_config('request.jwt.claims', '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}', true);
  sid := public.register_sale('c1c1c1c1-0000-0000-0000-00000000000a', null, 'borrar-anulada',
    '[{"product_id":"d1d1d1d1-0000-0000-0000-000000000001","cantidad":2,"precio_centavos":200000}]'::jsonb,
    '[{"monto_centavos":100000}]'::jsonb);
  update public.sales set estado = 'anulada' where id = sid;
  perform public.delete_sale(sid);
  select stock into stock_p1 from public.products where id = 'd1d1d1d1-0000-0000-0000-000000000001';
  reset role;
  select count(*) into n_pagos from public.payments where sale_id = sid;
  if stock_p1 <> 10 then raise exception 'FALLA 2a: stock = % (esperado 10)', stock_p1; end if;
  if n_pagos <> 0 then raise exception 'FALLA 2b: quedaron % pagos', n_pagos; end if;
end $$;

-- 3) Editar: cambia cantidades (sube una, baja otra), ajusta stock en ambos sentidos y el total.
do $$
declare sid uuid; s record; st1 int; st2 int; n int; nom text;
begin
  set local role authenticated;
  perform set_config('request.jwt.claims', '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}', true);
  sid := public.register_sale('c1c1c1c1-0000-0000-0000-00000000000a', null, 'editar',
    '[{"product_id":"d1d1d1d1-0000-0000-0000-000000000001","cantidad":4,"precio_centavos":200000},
      {"product_id":"d1d1d1d1-0000-0000-0000-000000000002","cantidad":1,"precio_centavos":90000}]'::jsonb,
    '[{"monto_centavos":300000}]'::jsonb);
  -- Stock tras vender: crema 6, labial 4. Ahora: crema 1 (devuelve 3), labial 3 (saca 2 más).
  perform public.update_sale(sid, 'c1c1c1c1-0000-0000-0000-00000000000a', current_date - 1,
    current_date + 10, '  editada  ',
    '[{"product_id":"d1d1d1d1-0000-0000-0000-000000000001","cantidad":1,"precio_centavos":250000},
      {"product_id":"d1d1d1d1-0000-0000-0000-000000000002","cantidad":3,"precio_centavos":90000}]'::jsonb);
  set constraints all immediate;
  set constraints all deferred;
  select * into s from public.sales where id = sid;
  select stock into st1 from public.products where id = 'd1d1d1d1-0000-0000-0000-000000000001';
  select stock into st2 from public.products where id = 'd1d1d1d1-0000-0000-0000-000000000002';
  select count(*) into n from public.sale_items where sale_id = sid;
  select nombre_producto into nom from public.sale_items where sale_id = sid and cantidad = 3;
  reset role;
  if st1 <> 9 or st2 <> 2 then raise exception 'FALLA 3a: stock crema = %, labial = % (esperado 9 y 2)', st1, st2; end if;
  if s.total_centavos <> 520000 then raise exception 'FALLA 3b: total = % (esperado 520000)', s.total_centavos; end if;
  if s.pagado_centavos <> 300000 or s.saldo_centavos <> 220000 then
    raise exception 'FALLA 3c: pagado = %, saldo = %', s.pagado_centavos, s.saldo_centavos;
  end if;
  if s.notas <> 'editada' or s.vendida_el <> current_date - 1 or s.vence_el <> current_date + 10 then
    raise exception 'FALLA 3d: datos de la venta mal guardados (% % %)', s.notas, s.vendida_el, s.vence_el;
  end if;
  if n <> 2 or nom <> 'Labial A' then raise exception 'FALLA 3e: productos vendidos = %, nombre = %', n, nom; end if;
end $$;

-- 4) Editar por debajo de lo cobrado se rechaza (BG007) y no cambia nada; también fecha futura,
--    sin productos, stock insuficiente y saldo sin clienta.
do $$
declare sid uuid; st1 int; st2 int; s record;
  bajo boolean := false; futura boolean := false; vacia boolean := false; sin_stock boolean := false;
  sin_clienta boolean := false;
begin
  set local role authenticated;
  perform set_config('request.jwt.claims', '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}', true);
  select id into sid from public.sales where notas = 'editada';
  begin
    perform public.update_sale(sid, 'c1c1c1c1-0000-0000-0000-00000000000a', null, null, null,
      '[{"product_id":"d1d1d1d1-0000-0000-0000-000000000001","cantidad":1,"precio_centavos":100000}]'::jsonb);
  exception when sqlstate 'BG007' then bajo := true; end;
  begin
    perform public.update_sale(sid, 'c1c1c1c1-0000-0000-0000-00000000000a', current_date + 1, null, null,
      '[{"product_id":"d1d1d1d1-0000-0000-0000-000000000001","cantidad":2,"precio_centavos":200000}]'::jsonb);
  exception when sqlstate 'BG008' then futura := true; end;
  begin
    perform public.update_sale(sid, 'c1c1c1c1-0000-0000-0000-00000000000a', null, null, null, '[]'::jsonb);
  exception when sqlstate 'BG002' then vacia := true; end;
  begin
    perform public.update_sale(sid, 'c1c1c1c1-0000-0000-0000-00000000000a', null, null, null,
      '[{"product_id":"d1d1d1d1-0000-0000-0000-000000000002","cantidad":6,"precio_centavos":90000}]'::jsonb);
  exception when sqlstate 'BG001' then sin_stock := true; end;
  begin
    perform public.update_sale(sid, null, null, null, null,
      '[{"product_id":"d1d1d1d1-0000-0000-0000-000000000001","cantidad":2,"precio_centavos":200000}]'::jsonb);
    set constraints all immediate;
  exception when sqlstate 'BG003' then sin_clienta := true; end;
  set constraints all deferred;
  select stock into st1 from public.products where id = 'd1d1d1d1-0000-0000-0000-000000000001';
  select stock into st2 from public.products where id = 'd1d1d1d1-0000-0000-0000-000000000002';
  select * into s from public.sales where id = sid;
  reset role;
  if not bajo then raise exception 'FALLA 4a: dejó el total por debajo de lo cobrado'; end if;
  if not futura then raise exception 'FALLA 4b: aceptó una fecha futura'; end if;
  if not vacia then raise exception 'FALLA 4c: aceptó una venta sin productos'; end if;
  if not sin_stock then raise exception 'FALLA 4d: vendió más stock del que había'; end if;
  if not sin_clienta then raise exception 'FALLA 4e: dejó saldo sin clienta'; end if;
  if st1 <> 9 or st2 <> 2 or s.total_centavos <> 520000 then
    raise exception 'FALLA 4f: un rechazo cambió datos (stock % / %, total %)', st1, st2, s.total_centavos;
  end if;
end $$;

-- 5) Editar una venta anulada se rechaza (BG006).
do $$
declare sid uuid; anulada boolean := false;
begin
  set local role authenticated;
  perform set_config('request.jwt.claims', '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}', true);
  sid := public.register_sale(null, null, 'para-anular',
    '[{"product_id":"d1d1d1d1-0000-0000-0000-000000000001","cantidad":1,"precio_centavos":200000}]'::jsonb,
    '[{"monto_centavos":200000}]'::jsonb);
  update public.sales set estado = 'anulada' where id = sid;
  begin
    perform public.update_sale(sid, null, null, null, null,
      '[{"product_id":"d1d1d1d1-0000-0000-0000-000000000001","cantidad":1,"precio_centavos":200000}]'::jsonb);
  exception when sqlstate 'BG006' then anulada := true; end;
  reset role;
  if not anulada then raise exception 'FALLA 5: se pudo editar una venta anulada'; end if;
end $$;

-- 6) B no puede borrar ni editar ventas de A, ni usar su clienta; anon no ejecuta nada.
do $$
declare sid uuid; borrar boolean := false; editar boolean := false; clienta boolean := false;
  anon_borrar boolean := false; anon_editar boolean := false; anon_pedido boolean := false; sigue int;
begin
  select id into sid from public.sales where notas = 'editada';
  set local role authenticated;
  perform set_config('request.jwt.claims', '{"sub":"bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb","role":"authenticated"}', true);
  begin perform public.delete_sale(sid); exception when sqlstate 'BG004' then borrar := true; end;
  begin
    perform public.update_sale(sid, null, null, null, null,
      '[{"product_id":"d1d1d1d1-0000-0000-0000-000000000001","cantidad":1,"precio_centavos":1}]'::jsonb);
  exception when sqlstate 'BG004' then editar := true; end;
  reset role;
  -- A intenta poner en su venta la clienta de B.
  set local role authenticated;
  perform set_config('request.jwt.claims', '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}', true);
  begin
    perform public.update_sale(sid, 'c1c1c1c1-0000-0000-0000-00000000000b', null, null, null,
      '[{"product_id":"d1d1d1d1-0000-0000-0000-000000000001","cantidad":1,"precio_centavos":250000},
        {"product_id":"d1d1d1d1-0000-0000-0000-000000000002","cantidad":3,"precio_centavos":90000}]'::jsonb);
  exception when sqlstate 'BG004' then clienta := true; end;
  reset role;
  set local role anon;
  begin perform public.delete_sale(sid); exception when insufficient_privilege then anon_borrar := true; end;
  begin perform public.update_sale(sid, null, null, null, null, '[]'::jsonb); exception when insufficient_privilege then anon_editar := true; end;
  begin perform public.delete_order(sid); exception when insufficient_privilege then anon_pedido := true; end;
  reset role;
  select count(*) into sigue from public.sales where id = sid;
  if not borrar then raise exception 'FALLA 6a: B borró una venta de A'; end if;
  if not editar then raise exception 'FALLA 6b: B editó una venta de A'; end if;
  if not clienta then raise exception 'FALLA 6c: A usó una clienta de B'; end if;
  if not (anon_borrar and anon_editar and anon_pedido) then raise exception 'FALLA 6d: anon ejecutó una función'; end if;
  if sigue <> 1 then raise exception 'FALLA 6e: la venta de A desapareció'; end if;
end $$;

-- 7) Pedidos: borrar uno recibido descuenta lo que sumó (sin bajar de 0); uno pendiente no toca
--    el stock; B no puede borrar pedidos de A.
do $$
declare recibido uuid; pendiente uuid; ajeno uuid; st1 int; st2 int; n int; b_borra boolean := false;
begin
  set local role authenticated;
  perform set_config('request.jwt.claims', '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}', true);
  -- Stock antes: crema 9, labial 2.
  recibido := public.register_order(null, '[
    {"product_id":"d1d1d1d1-0000-0000-0000-000000000001","cantidad":5},
    {"product_id":"d1d1d1d1-0000-0000-0000-000000000002","cantidad":4}]'::jsonb);
  perform public.receive_order(recibido);            -- crema 14, labial 6
  update public.products set stock = 1 where id = 'd1d1d1d1-0000-0000-0000-000000000002'; -- se vendieron 5
  pendiente := public.register_order(null, '[{"product_id":"d1d1d1d1-0000-0000-0000-000000000001","cantidad":7}]'::jsonb);
  ajeno := public.register_points_order(10);
  perform public.delete_order(recibido);             -- crema 9, labial max(1 - 4, 0) = 0
  perform public.delete_order(pendiente);            -- sin cambios
  select stock into st1 from public.products where id = 'd1d1d1d1-0000-0000-0000-000000000001';
  select stock into st2 from public.products where id = 'd1d1d1d1-0000-0000-0000-000000000002';
  reset role;
  set local role authenticated;
  perform set_config('request.jwt.claims', '{"sub":"bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb","role":"authenticated"}', true);
  begin perform public.delete_order(ajeno); exception when sqlstate 'BP003' then b_borra := true; end;
  reset role;
  select count(*) into n from public.order_items where order_id in (recibido, pendiente);
  if st1 <> 9 or st2 <> 0 then raise exception 'FALLA 7a: stock crema = %, labial = % (esperado 9 y 0)', st1, st2; end if;
  if n <> 0 or exists (select 1 from public.orders where id in (recibido, pendiente)) then
    raise exception 'FALLA 7b: quedaron pedidos o renglones';
  end if;
  if not b_borra or not exists (select 1 from public.orders where id = ajeno) then
    raise exception 'FALLA 7c: B borró un pedido de A';
  end if;
end $$;

rollback;
