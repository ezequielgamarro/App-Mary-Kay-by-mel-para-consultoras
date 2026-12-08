-- Pruebas de public.home_summary: totales correctos y aislamiento entre usuarias.
-- Se ejecutan DESPUÉS de aplicar la migración, dentro de una transacción que termina en
-- ROLLBACK: no deja datos. Cada bloque lanza una excepción si falla.
-- Usuarias de prueba: A = ...aaaa, B = ...bbbb. «Hoy» = 2026-12-15.

begin;

insert into auth.users (id, instance_id, aud, role, email)
values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a@test.invalid'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'b@test.invalid');

insert into public.clients (id, user_id, nombre) values
  ('c1c1c1c1-0000-0000-0000-00000000000a', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Ana'),
  ('c1c1c1c1-0000-0000-0000-00000000000c', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Carla'),
  ('c1c1c1c1-0000-0000-0000-00000000000b', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Clienta de B');

-- A: valor de stock 10×1000 + 0×500 + 2×300 = 10.600; uno sin stock y uno bajo (2 <= 3).
insert into public.products (id, user_id, nombre, costo_centavos, precio_centavos, stock, stock_minimo) values
  ('d1d1d1d1-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Crema', 1000, 2000, 10, 0),
  ('d1d1d1d1-0000-0000-0000-000000000002', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Labial', 500, 900, 0, 0),
  ('d1d1d1d1-0000-0000-0000-000000000003', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Rímel', 300, 800, 2, 3),
  ('d1d1d1d1-0000-0000-0000-00000000000b', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Crema B', 99999, 99999, 99, 0);

-- Ventas cargadas como administrador (sin triggers de stock de por medio: solo importan totales).
insert into public.sales (id, user_id, client_id, vendida_el, vence_el, estado, total_centavos, pagado_centavos) values
  -- Del mes, Ana debe 3.000 y venció.
  ('e1e1e1e1-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'c1c1c1c1-0000-0000-0000-00000000000a', '2026-12-02', '2026-12-10', 'activa', 5000, 2000),
  -- Del mes, Carla debe 8.000 sin vencer.
  ('e1e1e1e1-0000-0000-0000-000000000002', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'c1c1c1c1-0000-0000-0000-00000000000c', '2026-12-05', '2026-12-30', 'activa', 8000, 0),
  -- Del mes pasado, Carla debe 1.000 más: cuenta para «por cobrar», no para el mes.
  ('e1e1e1e1-0000-0000-0000-000000000003', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'c1c1c1c1-0000-0000-0000-00000000000c', '2026-11-20', null, 'activa', 1000, 0),
  -- Anulada del mes: no cuenta para nada.
  ('e1e1e1e1-0000-0000-0000-000000000004', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', null, '2026-12-06', null, 'anulada', 7000, 0),
  -- De B.
  ('e1e1e1e1-0000-0000-0000-00000000000b', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'c1c1c1c1-0000-0000-0000-00000000000b', '2026-12-03', null, 'activa', 50000, 0);

-- Ganancia del mes de A: 2×(2000-1000) + 1×(900-500) = 2.400 (la anulada no suma).
alter table public.sale_items disable trigger user;
insert into public.sale_items (sale_id, user_id, product_id, nombre_producto, cantidad, precio_centavos, costo_centavos) values
  ('e1e1e1e1-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'd1d1d1d1-0000-0000-0000-000000000001', 'Crema', 2, 2000, 1000),
  ('e1e1e1e1-0000-0000-0000-000000000002', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'd1d1d1d1-0000-0000-0000-000000000002', 'Labial', 1, 900, 500),
  ('e1e1e1e1-0000-0000-0000-000000000004', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'd1d1d1d1-0000-0000-0000-000000000001', 'Crema', 5, 2000, 1000);
alter table public.sale_items enable trigger user;

insert into public.expenses (user_id, fecha, concepto, monto_centavos) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '2026-12-01', 'Envío', 700),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '2026-11-30', 'Del mes pasado', 9999),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '2026-12-01', 'De B', 5555);

-- 1) A ve sus totales y nada de B.
do $$
declare r jsonb;
begin
  set local role authenticated;
  perform set_config('request.jwt.claims', '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}', true);
  r := public.home_summary('2026-12-15');
  if (r ->> 'vendido_mes')::bigint <> 13000 then raise exception 'vendido_mes: %', r; end if;
  if (r ->> 'ventas_mes')::int <> 2 then raise exception 'ventas_mes: %', r; end if;
  if (r ->> 'ganancia_mes')::bigint <> 2400 then raise exception 'ganancia_mes: %', r; end if;
  if (r ->> 'gastos_mes')::bigint <> 700 then raise exception 'gastos_mes: %', r; end if;
  if (r ->> 'por_cobrar')::bigint <> 12000 then raise exception 'por_cobrar: %', r; end if;
  if (r ->> 'valor_stock')::bigint <> 10600 then raise exception 'valor_stock: %', r; end if;
  if (r ->> 'productos_sin_stock')::int <> 1 then raise exception 'sin_stock: %', r; end if;
  if (r ->> 'productos_stock_bajo')::int <> 1 then raise exception 'stock_bajo: %', r; end if;
  -- Vencidas primero: Ana (3.000, vencida) antes que Carla (9.000, sin vencer).
  if jsonb_array_length(r -> 'deudoras') <> 2 then raise exception 'deudoras: %', r; end if;
  if r -> 'deudoras' -> 0 ->> 'nombre' <> 'Ana' then raise exception 'orden deudoras: %', r; end if;
  if (r -> 'deudoras' -> 1 ->> 'saldo')::bigint <> 9000 then raise exception 'saldo Carla: %', r; end if;
  if (r -> 'deudoras' -> 1 ->> 'vence_el') <> '2026-12-30' then raise exception 'vence Carla: %', r; end if;
  reset role;
end $$;

-- 2) B solo ve lo suyo.
do $$
declare r jsonb;
begin
  set local role authenticated;
  perform set_config('request.jwt.claims', '{"sub":"bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb","role":"authenticated"}', true);
  r := public.home_summary('2026-12-15');
  if (r ->> 'vendido_mes')::bigint <> 50000 then raise exception 'B vendido_mes: %', r; end if;
  if (r ->> 'gastos_mes')::bigint <> 5555 then raise exception 'B gastos_mes: %', r; end if;
  if r -> 'deudoras' -> 0 ->> 'nombre' <> 'Clienta de B' then raise exception 'B deudoras: %', r; end if;
  reset role;
end $$;

-- 3) anon no puede ejecutarla.
do $$
begin
  set local role anon;
  begin
    perform public.home_summary('2026-12-15');
    raise exception 'anon pudo ejecutar home_summary';
  exception when insufficient_privilege then null;
  end;
  reset role;
end $$;

-- 4) Usuaria sin datos: todo en cero y sin deudoras.
do $$
declare r jsonb;
begin
  set local role authenticated;
  perform set_config('request.jwt.claims', '{"sub":"cccccccc-cccc-cccc-cccc-cccccccccccc","role":"authenticated"}', true);
  r := public.home_summary('2026-12-15');
  if (r ->> 'vendido_mes')::bigint <> 0 or jsonb_array_length(r -> 'deudoras') <> 0 then
    raise exception 'vacía: %', r;
  end if;
  reset role;
end $$;

rollback;
