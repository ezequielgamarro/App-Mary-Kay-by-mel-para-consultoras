-- Pruebas de cuántos niveles del equipo ve cada plan (migración equipo_por_plan).
-- Transacción que termina en ROLLBACK: no deja datos. Cada bloque lanza una excepción si falla.
-- Directora D (...dddd) con un equipo en cadena de 4 niveles: N1 → N2 → N3 → N4, todas comparten.

begin;

insert into auth.users (id, instance_id, aud, role, email)
values
  ('dddddddd-dddd-dddd-dddd-dddddddddddd', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'd@test.invalid'),
  ('11111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'n1@test.invalid'),
  ('22222222-2222-2222-2222-222222222222', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'n2@test.invalid'),
  ('33333333-3333-3333-3333-333333333333', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'n3@test.invalid'),
  ('44444444-4444-4444-4444-444444444444', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'n4@test.invalid');

update public.profiles set patrocinadora_id = 'dddddddd-dddd-dddd-dddd-dddddddddddd', comparte_con_patrocinadora = true, compartido_desde = current_date
 where id = '11111111-1111-1111-1111-111111111111';
update public.profiles set patrocinadora_id = '11111111-1111-1111-1111-111111111111', comparte_con_patrocinadora = true, compartido_desde = current_date
 where id = '22222222-2222-2222-2222-222222222222';
update public.profiles set patrocinadora_id = '22222222-2222-2222-2222-222222222222', comparte_con_patrocinadora = true, compartido_desde = current_date
 where id = '33333333-3333-3333-3333-333333333333';
update public.profiles set patrocinadora_id = '33333333-3333-3333-3333-333333333333', comparte_con_patrocinadora = true, compartido_desde = current_date
 where id = '44444444-4444-4444-4444-444444444444';
insert into public.orders (user_id, estado, puntos)
select id, 'pendiente', 100 from public.profiles
 where id in ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222',
              '33333333-3333-3333-3333-333333333333', '44444444-4444-4444-4444-444444444444');

create temp table visto (plan text, tree int, downline int, summary int, activity int) on commit drop;
grant all on visto to authenticated;

create function pg_temp.medir(p_plan text) returns void language plpgsql as $$
begin
  set local role authenticated;
  perform set_config('request.jwt.claims', '{"sub":"dddddddd-dddd-dddd-dddd-dddddddddddd","role":"authenticated"}', true);
  insert into visto values (
    p_plan,
    (select count(*) from public.team_tree(null)),
    (select count(*) from public.my_downline()),
    (select count(*) from public.team_summary(null)),
    (select count(distinct member_id) from public.team_activity(30))
  );
  reset role;
end $$;

-- 1) Prueba de 14 días (la cuenta nueva): ve todo.
select pg_temp.medir('prueba');

-- 2) Gratis: no ve nada.
delete from public.plan_periods where user_id = 'dddddddd-dddd-dddd-dddd-dddddddddddd';
select pg_temp.medir('gratis');

-- 3) Pro: 2 niveles.
insert into public.plan_periods (user_id, plan, desde, hasta, origen)
values ('dddddddd-dddd-dddd-dddd-dddddddddddd', 'pro', current_date - 1, current_date + 30, 'regalo');
select pg_temp.medir('pro');

-- 4) Pro Líder pago: todo.
insert into public.plan_periods (user_id, plan, desde, hasta, origen)
values ('dddddddd-dddd-dddd-dddd-dddddddddddd', 'pro_lider', current_date - 1, current_date + 30, 'regalo');
select pg_temp.medir('pro_lider');

do $$
declare r record;
begin
  for r in select * from visto loop
    if (r.plan in ('prueba', 'pro_lider') and (r.tree, r.downline, r.summary, r.activity) <> (4, 4, 1, 4))
    or (r.plan = 'pro' and (r.tree, r.downline, r.summary, r.activity) <> (2, 2, 1, 2))
    or (r.plan = 'gratis' and (r.tree, r.downline, r.summary, r.activity) <> (0, 0, 0, 0)) then
      raise exception 'FALLA plan %: tree % downline % summary % activity %',
        r.plan, r.tree, r.downline, r.summary, r.activity;
    end if;
  end loop;
end $$;

-- 5) La consultora de nivel 1 en plan gratis sigue viendo la reunión de su directora.
do $$
declare n integer;
begin
  delete from public.plan_periods where user_id = '11111111-1111-1111-1111-111111111111';
  insert into public.meetings (user_id, titulo, fecha, alcance)
  values ('dddddddd-dddd-dddd-dddd-dddddddddddd', 'Reunión de prueba', current_date + 1, 'primera_linea');
  set local role authenticated;
  perform set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
  select count(*) into n from public.meetings;
  reset role;
  if n <> 1 then raise exception 'FALLA 5: la consultora gratis ve % reuniones de su directora', n; end if;
end $$;

select plan, tree, downline, summary, activity from visto;
rollback;
