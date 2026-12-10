-- Pruebas de planes, tope de clientas y cobro manual (migración planes_y_cobro_manual).
-- Se ejecutan DESPUÉS de aplicar la migración, dentro de una transacción que termina en
-- ROLLBACK: no deja datos. Cada bloque lanza una excepción si falla.
-- Usuarias: A = consultora (...aaaa), B = otra consultora (...bbbb), C = administradora (...cccc).

begin;

insert into auth.users (id, instance_id, aud, role, email)
values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a@test.invalid'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'b@test.invalid'),
  ('cccccccc-cccc-cccc-cccc-cccccccccccc', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'c@test.invalid');
insert into private.app_admins (user_id) values ('cccccccc-cccc-cccc-cccc-cccccccccccc');

-- 1) Una cuenta nueva arranca con 14 días de prueba y sin tope de clientas.
do $$
declare r record;
begin
  set local role authenticated;
  perform set_config('request.jwt.claims', '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}', true);
  select * into r from public.my_plan();
  reset role;
  if r.plan <> 'prueba' or r.limite_clientas is not null or r.es_admin
     or r.hasta <> (now() at time zone 'America/Argentina/Buenos_Aires')::date + 13 then
    raise exception 'FALLA 1: plan inicial %', row_to_json(r);
  end if;
end $$;

-- Termina la prueba de A (como si hubieran pasado los 14 días).
delete from public.plan_periods where user_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';

-- 2) Plan gratis: 7 clientas entran, la octava no.
do $$
declare ok boolean := false; r record;
begin
  set local role authenticated;
  perform set_config('request.jwt.claims', '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}', true);
  insert into public.clients (nombre) select 'Clienta ' || g from generate_series(1, 7) g;
  begin
    insert into public.clients (nombre) values ('Octava');
  exception when others then
    ok := sqlerrm like '%7 clientas%';
  end;
  select * into r from public.my_plan();
  reset role;
  if not ok then raise exception 'FALLA 2: la octava clienta entró en el plan gratis'; end if;
  if r.plan <> 'gratis' or r.limite_clientas <> 7 or r.clientas <> 7 then
    raise exception 'FALLA 2: my_plan en gratis %', row_to_json(r);
  end if;
end $$;

-- 3) Nadie escribe planes ni avisos directo en las tablas.
do $$
declare ok1 boolean := false; ok2 boolean := false; ok3 boolean := false;
begin
  set local role authenticated;
  perform set_config('request.jwt.claims', '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}', true);
  begin
    insert into public.plan_periods (user_id, plan, desde, hasta, origen)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'pro', current_date, current_date + 365, 'regalo');
  exception when others then ok1 := true;
  end;
  begin
    insert into public.payment_requests (plan, periodo, monto_centavos) values ('pro', 'mes', 1);
  exception when others then ok2 := true;
  end;
  begin
    update public.app_settings set transferencia_alias = 'trampa';
    ok3 := not found;
  exception when others then ok3 := true;
  end;
  reset role;
  if not (ok1 and ok2 and ok3) then raise exception 'FALLA 3: escritura directa % % %', ok1, ok2, ok3; end if;
end $$;

-- 4) «Ya transferí»: el monto sale de la configuración; un solo aviso pendiente; el comprobante
--    tiene que estar en su carpeta.
do $$
declare v_id uuid; v_monto bigint; ok_dup boolean := false; ok_path boolean := false;
begin
  set local role authenticated;
  perform set_config('request.jwt.claims', '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}', true);
  begin
    perform public.submit_payment_request('pro', 'mes', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb/x.jpg', null);
  exception when others then ok_path := true;
  end;
  v_id := public.submit_payment_request('pro', 'mes', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/x.jpg', ' transferí hoy ');
  begin
    perform public.submit_payment_request('pro', 'anio', null, null);
  exception when others then ok_dup := sqlerrm like '%esperando revisión%';
  end;
  select monto_centavos into v_monto from public.payment_requests where id = v_id;
  reset role;
  if not ok_path then raise exception 'FALLA 4: aceptó un comprobante de otra carpeta'; end if;
  if not ok_dup then raise exception 'FALLA 4: aceptó dos avisos pendientes'; end if;
  if v_monto <> (select precio_pro_mes from public.app_settings) then
    raise exception 'FALLA 4: monto % no sale de la configuración', v_monto;
  end if;
end $$;

-- 5) B no ve el aviso de A y una consultora no usa el panel de administración.
do $$
declare n integer; ok boolean := false;
begin
  set local role authenticated;
  perform set_config('request.jwt.claims', '{"sub":"bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb","role":"authenticated"}', true);
  select count(*) into n from public.payment_requests;
  begin
    perform * from public.admin_payment_requests('pendiente');
  exception when others then ok := true;
  end;
  begin
    perform public.admin_resolve_payment(
      (select id from public.payment_requests limit 1), true, 365, null);
    ok := false;
  exception when others then null;
  end;
  reset role;
  if n <> 0 then raise exception 'FALLA 5: B ve % avisos ajenos', n; end if;
  if not ok then raise exception 'FALLA 5: una consultora usó el panel de administración'; end if;
end $$;

-- 6) La administradora aprueba 30 días: A pasa a Pro hasta hoy + 29 y ya puede sumar clientas.
do $$
declare v_id uuid; n integer; r record; ok_again boolean := false;
begin
  set local role authenticated;
  perform set_config('request.jwt.claims', '{"sub":"cccccccc-cccc-cccc-cccc-cccccccccccc","role":"authenticated"}', true);
  select id into v_id from public.admin_payment_requests('pendiente')
   where user_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  if v_id is null then raise exception 'FALLA 6: la administradora no ve el aviso'; end if;
  perform public.admin_resolve_payment(v_id, true, 30, null);
  begin
    perform public.admin_resolve_payment(v_id, true, 30, null);
  exception when others then ok_again := true;
  end;

  perform set_config('request.jwt.claims', '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}', true);
  select * into r from public.my_plan();
  insert into public.clients (nombre) values ('Octava con Pro');
  select count(*) into n from public.clients;
  reset role;
  if not ok_again then raise exception 'FALLA 6: se pudo aprobar dos veces'; end if;
  if r.plan <> 'pro' or r.limite_clientas is not null
     or r.hasta <> (now() at time zone 'America/Argentina/Buenos_Aires')::date + 29 then
    raise exception 'FALLA 6: plan después de aprobar %', row_to_json(r);
  end if;
  if n <> 8 then raise exception 'FALLA 6: con Pro tiene % clientas, esperado 8', n; end if;
end $$;

-- 7) Pro Líder gratis: 20 consultoras activas en su equipo (una en segundo nivel).
do $$
declare r record;
begin
  insert into auth.users (id, instance_id, aud, role, email)
  select ('dddddddd-dddd-dddd-dddd-' || lpad(g::text, 12, '0'))::uuid,
         '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
         'd' || g || '@test.invalid'
  from generate_series(1, 20) g;
  update public.profiles set patrocinadora_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'
   where id::text like 'dddddddd-%' and id <> 'dddddddd-dddd-dddd-dddd-000000000020';
  update public.profiles set patrocinadora_id = 'dddddddd-dddd-dddd-dddd-000000000001'
   where id = 'dddddddd-dddd-dddd-dddd-000000000020';
  insert into public.orders (user_id, estado)
  select id, 'pendiente' from public.profiles where id::text like 'dddddddd-%';
  delete from public.plan_periods where user_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';

  set local role authenticated;
  perform set_config('request.jwt.claims', '{"sub":"bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb","role":"authenticated"}', true);
  select * into r from public.my_plan();
  reset role;
  if r.plan <> 'pro_lider' or not r.lider_por_equipo or r.activas <> 20 then
    raise exception 'FALLA 7: Pro Líder por equipo %', row_to_json(r);
  end if;

  -- Con un pedido cancelado, esa consultora no cuenta: baja a 19 y vuelve a gratis.
  update public.orders set estado = 'cancelado' where user_id = 'dddddddd-dddd-dddd-dddd-000000000020';
  set local role authenticated;
  select * into r from public.my_plan();
  reset role;
  if r.plan <> 'gratis' or r.activas <> 19 then
    raise exception 'FALLA 7: con 19 activas %', row_to_json(r);
  end if;
end $$;

rollback;
