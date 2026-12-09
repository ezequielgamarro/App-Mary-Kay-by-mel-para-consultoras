-- Pruebas de lotes de stock, pedidos por catálogo, Círculo Rosa y equipo en 3 niveles
-- (20261209164839_stock_lots.sql, 20261209164931_catalog_orders.sql, 20261209164932_team_tree.sql).
-- Se ejecutan DESPUÉS de aplicar las migraciones, dentro de una transacción que termina en
-- ROLLBACK: no deja datos. Cada bloque lanza una excepción si falla.
-- Usuarias de prueba: A..E = ...aaaa a ...eeee (A directora, B de A, C de B, D de C, E de D).

begin;

insert into auth.users (id, instance_id, aud, role, email)
values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a@test.invalid'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'b@test.invalid'),
  ('cccccccc-cccc-cccc-cccc-cccccccccccc', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'c@test.invalid'),
  ('dddddddd-dddd-dddd-dddd-dddddddddddd', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'd@test.invalid'),
  ('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'e@test.invalid');

insert into public.products (id, user_id, nombre, costo_centavos, precio_centavos, stock) values
  ('d1d1d1d1-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Crema A', 1000, 2000, 10);

-- 1) Alta con unidades: un lote con ese costo y el valor al costo.
do $$
declare n int; v bigint;
begin
  select count(*) into n from public.stock_lots
  where product_id = 'd1d1d1d1-0000-0000-0000-000000000001' and restante = 10 and costo_centavos = 1000;
  select valor_costo_centavos into v from public.products where id = 'd1d1d1d1-0000-0000-0000-000000000001';
  if n <> 1 or v <> 10000 then raise exception 'FALLA 1: lotes=% valor=%', n, v; end if;
end $$;

-- 2) add_stock con 40 %: lote nuevo a 1200; el costo del producto sigue siendo el del más viejo.
do $$
declare p record;
begin
  set local role authenticated;
  perform set_config('request.jwt.claims', '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}', true);
  perform public.add_stock('d1d1d1d1-0000-0000-0000-000000000001', 5, 40::smallint);
  select stock, costo_centavos, valor_costo_centavos into p
  from public.products where id = 'd1d1d1d1-0000-0000-0000-000000000001';
  reset role;
  if p.stock <> 15 or p.costo_centavos <> 1000 or p.valor_costo_centavos <> 16000 then
    raise exception 'FALLA 2: %', p;
  end if;
end $$;

-- 3) Venta de 12: usa 10 del lote viejo y 2 del nuevo; costo promedio 1033; queda 3 a 1200.
--    4) Anularla devuelve las unidades a sus lotes.
do $$
declare sid uuid; c bigint; p record;
begin
  set local role authenticated;
  perform set_config('request.jwt.claims', '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}', true);
  sid := public.register_sale(null, null, 'lotes',
    '[{"product_id":"d1d1d1d1-0000-0000-0000-000000000001","cantidad":12,"precio_centavos":2000}]'::jsonb,
    '[{"monto_centavos":24000}]'::jsonb);
  select costo_centavos into c from public.sale_items where sale_id = sid;
  select stock, costo_centavos, valor_costo_centavos into p
  from public.products where id = 'd1d1d1d1-0000-0000-0000-000000000001';
  if c <> 1033 or p.stock <> 3 or p.costo_centavos <> 1200 or p.valor_costo_centavos <> 3600 then
    raise exception 'FALLA 3: costo venta=% producto=%', c, p;
  end if;
  update public.sales set estado = 'anulada' where id = sid;
  select stock, costo_centavos, valor_costo_centavos into p
  from public.products where id = 'd1d1d1d1-0000-0000-0000-000000000001';
  reset role;
  if p.stock <> 15 or p.costo_centavos <> 1000 or p.valor_costo_centavos <> 16000 then
    raise exception 'FALLA 4: %', p;
  end if;
end $$;

-- 5) − desde la app (update directo de stock) saca del lote más viejo.
--    6) La app no puede cambiar el costo directo mientras hay lotes con unidades.
do $$
declare p record;
begin
  set local role authenticated;
  perform set_config('request.jwt.claims', '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}', true);
  update public.products set stock = 13 where id = 'd1d1d1d1-0000-0000-0000-000000000001';
  update public.products set costo_centavos = 1 where id = 'd1d1d1d1-0000-0000-0000-000000000001';
  select stock, costo_centavos, valor_costo_centavos into p
  from public.products where id = 'd1d1d1d1-0000-0000-0000-000000000001';
  reset role;
  if p.stock <> 13 or p.costo_centavos <> 1000 or p.valor_costo_centavos <> 14000 then
    raise exception 'FALLA 5/6: %', p;
  end if;
end $$;

-- 7) Pedido por catálogo: puntos y costo con el descuento; al recibir, lote con 40 %;
--    borrarlo saca lo que queda de su lote.
do $$
declare oid uuid; o record; i record; p record; l record; n int;
begin
  set local role authenticated;
  perform set_config('request.jwt.claims', '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}', true);
  oid := public.register_catalog_order(
    '[{"sku":"10210526","cantidad":1},{"sku":"10210526","cantidad":1}]'::jsonb, 40::smallint);
  select puntos, descuento_pct, estado into o from public.orders where id = oid;
  select i2.cantidad, i2.costo_centavos, i2.precio_centavos, i2.puntos, i2.product_id into i
  from public.order_items i2 where i2.order_id = oid;
  select c.puntos as pts, c.precio_centavos as precio into l from public.catalog_products c where c.sku = '10210526';
  if o.puntos <> 2 * l.pts or o.descuento_pct <> 40 or i.cantidad <> 2
     or i.costo_centavos <> round(l.precio * 0.6) or i.precio_centavos <> l.precio then
    raise exception 'FALLA 7a: pedido=% renglon=%', o, i;
  end if;
  select stock into p from public.products where id = i.product_id;
  if p.stock <> 0 then raise exception 'FALLA 7b: stock antes de recibir = %', p.stock; end if;

  perform public.receive_order(oid);
  select stock, valor_costo_centavos into p from public.products where id = i.product_id;
  select count(*) into n from public.stock_lots
  where order_id = oid and descuento_pct = 40 and restante = 2 and origen = 'pedido';
  if p.stock <> 2 or n <> 1 or p.valor_costo_centavos <> 2 * i.costo_centavos then
    raise exception 'FALLA 7c: producto=% lotes=%', p, n;
  end if;

  perform public.delete_order(oid);
  select stock, valor_costo_centavos into p from public.products where id = i.product_id;
  select count(*) into n from public.stock_lots where product_id = i.product_id;
  reset role;
  if p.stock <> 0 or n <> 0 or p.valor_costo_centavos <> 0 then
    raise exception 'FALLA 7d: producto=% lotes=%', p, n;
  end if;
end $$;

-- 8) Corregir el costo de un lote con un descuento; 9) otra usuaria no puede tocar lotes ajenos.
do $$
declare lid uuid; p record; ok boolean := false;
begin
  select id into lid from public.stock_lots
  where product_id = 'd1d1d1d1-0000-0000-0000-000000000001' order by created_at limit 1;
  set local role authenticated;
  perform set_config('request.jwt.claims', '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}', true);
  perform public.set_lot_cost(lid, 25::smallint);
  select costo_centavos, valor_costo_centavos into p
  from public.products where id = 'd1d1d1d1-0000-0000-0000-000000000001';
  -- Lote viejo: 8 restantes a 1500 (2000 con 25 %) + 5 a 1200.
  if p.costo_centavos <> 1500 or p.valor_costo_centavos <> 8 * 1500 + 5 * 1200 then
    raise exception 'FALLA 8: %', p;
  end if;

  perform set_config('request.jwt.claims', '{"sub":"bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb","role":"authenticated"}', true);
  begin
    perform public.add_stock('d1d1d1d1-0000-0000-0000-000000000001', 1, 25::smallint);
  exception when sqlstate 'BS001' then ok := true;
  end;
  if not ok then raise exception 'FALLA 9a: B sumó stock a un producto de A'; end if;
  ok := false;
  begin
    perform public.set_lot_cost(lid, 0::smallint);
  exception when sqlstate 'BS001' then ok := true;
  end;
  if not ok then raise exception 'FALLA 9b: B corrigió un lote de A'; end if;
  if exists (select 1 from public.stock_lots) then
    raise exception 'FALLA 9c: B ve lotes de A';
  end if;
  reset role;
end $$;

-- 10) Círculo Rosa: se guarda con el mes actual y se borra con null; fuera de rango se rechaza.
do $$
declare p record; ok boolean := false;
begin
  set local role authenticated;
  perform set_config('request.jwt.claims', '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}', true);
  perform public.set_circulo_rosa(6::smallint);
  select circulo_rosa_mes, circulo_rosa_ref into p from public.profiles
  where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  if p.circulo_rosa_mes <> 6
     or p.circulo_rosa_ref <> date_trunc('month', now() at time zone 'America/Argentina/Buenos_Aires')::date then
    raise exception 'FALLA 10a: %', p;
  end if;
  begin
    perform public.set_circulo_rosa(0::smallint);
  exception when sqlstate 'BR001' then ok := true;
  end;
  perform public.set_circulo_rosa(null);
  select circulo_rosa_mes, circulo_rosa_ref into p from public.profiles
  where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  reset role;
  if not ok or p.circulo_rosa_mes is not null or p.circulo_rosa_ref is not null then
    raise exception 'FALLA 10b: ok=% perfil=%', ok, p;
  end if;
end $$;

-- 11) Equipo: A ve B (1), C (2) y D (3), no a E (4); ve el pedido de C en las novedades.
--     Si B deja de compartir, A no ve a C ni a D.
update public.profiles set patrocinadora_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', comparte_con_patrocinadora = true
  where id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
update public.profiles set patrocinadora_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', comparte_con_patrocinadora = true
  where id = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
update public.profiles set patrocinadora_id = 'cccccccc-cccc-cccc-cccc-cccccccccccc', comparte_con_patrocinadora = true
  where id = 'dddddddd-dddd-dddd-dddd-dddddddddddd';
update public.profiles set patrocinadora_id = 'dddddddd-dddd-dddd-dddd-dddddddddddd', comparte_con_patrocinadora = true
  where id = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee';

do $$
declare niveles text; pts bigint; n int; act record;
begin
  set local role authenticated;
  perform set_config('request.jwt.claims', '{"sub":"cccccccc-cccc-cccc-cccc-cccccccccccc","role":"authenticated"}', true);
  perform public.register_points_order(1200, null, null, 35::smallint);

  perform set_config('request.jwt.claims', '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}', true);
  select string_agg(substr(member_id::text, 1, 1) || nivel, ',' order by nivel) into niveles
  from public.team_tree();
  if niveles <> 'b1,c2,d3' then raise exception 'FALLA 11a: árbol = %', niveles; end if;
  select puntos_mes into pts from public.team_tree() where member_id = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
  if pts <> 1200 then raise exception 'FALLA 11b: puntos de C = %', pts; end if;
  select * into act from public.team_activity(30);
  if act.member_id <> 'cccccccc-cccc-cccc-cccc-cccccccccccc' or act.puntos <> 1200
     or act.descuento_pct <> 35 or act.nivel <> 2 then
    raise exception 'FALLA 11c: novedad = %', act;
  end if;

  -- B no ve a A (no está debajo) y ve a C y D en niveles 1 y 2.
  perform set_config('request.jwt.claims', '{"sub":"bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb","role":"authenticated"}', true);
  select string_agg(substr(member_id::text, 1, 1) || nivel, ',' order by nivel) into niveles
  from public.team_tree();
  if niveles <> 'c1,d2,e3' then raise exception 'FALLA 11d: árbol de B = %', niveles; end if;

  perform public.set_team_sharing(false);
  perform set_config('request.jwt.claims', '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}', true);
  select count(*) into n from public.team_tree();
  if n <> 1 then raise exception 'FALLA 11e: con B sin compartir, A ve % integrantes', n; end if;
  select count(*) into n from public.team_activity(30);
  if n <> 0 then raise exception 'FALLA 11f: con B sin compartir, A ve % novedades', n; end if;
  reset role;
end $$;

-- 12) La actualización del catálogo es solo del servidor y rechaza un catálogo incompleto.
do $$
declare ok boolean := false;
begin
  set local role authenticated;
  begin
    perform public.apply_catalog_update('[]'::jsonb);
  exception when insufficient_privilege then ok := true;
  end;
  reset role;
  if not ok then raise exception 'FALLA 12a: authenticated pudo actualizar el catálogo'; end if;
  ok := false;
  begin
    perform public.apply_catalog_update('[{"sku":"1"}]'::jsonb);
  exception when sqlstate 'BC001' then ok := true;
  end;
  if not ok then raise exception 'FALLA 12b: aceptó un catálogo incompleto'; end if;
end $$;

select 'OK: todas las pruebas de lotes, pedidos por catálogo y equipo pasaron' as resultado;

rollback;
