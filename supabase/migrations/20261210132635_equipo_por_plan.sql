-- Cuántos niveles del equipo ve cada plan.
--
--   * Gratis: nada (no ve su equipo; sí puede ser parte del equipo de otra y compartir sus números).
--   * Pro: 2 niveles (primera y segunda línea).
--   * Pro Líder (pago, gratis por 20 activas) y la prueba de 14 días: todo el equipo (10 niveles).
--
-- Se aplica en la base: `my_downline` (y con ella `is_my_downline`, metas, reuniones y asistencia),
-- `team_tree`, `team_activity` y `team_summary` cortan en los niveles del plan. Antes `team_tree` y
-- `team_activity` cortaban fijo en 3 para todas.
-- Lo que ve una consultora de su línea ascendente (metas o reuniones que le puso su directora) no
-- depende de su plan.

create function private.team_depth(p_user uuid)
returns integer
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_plan text;
begin
  select cp.plan into v_plan from private.current_period(p_user) cp;
  if v_plan in ('pro_lider', 'prueba') then
    return 10;
  end if;
  if private.active_team_count(p_user) >= 20 then
    return 10;
  end if;
  if v_plan = 'pro' then
    return 2;
  end if;
  return 0;
end;
$$;
revoke execute on function private.team_depth(uuid) from public, anon, authenticated;

create or replace function public.my_downline()
returns table (member_id uuid, patrocinadora_id uuid, nivel integer)
language sql
stable
security definer
set search_path = ''
as $$
  with recursive lim as (
    select private.team_depth((select auth.uid())) as niveles
  ),
  arbol as (
    select p.id, p.patrocinadora_id, 1 as nivel, p.comparte_con_patrocinadora
    from public.profiles p, lim
    where p.patrocinadora_id = (select auth.uid()) and lim.niveles >= 1
    union all
    select p.id, p.patrocinadora_id, a.nivel + 1, p.comparte_con_patrocinadora
    from public.profiles p
    join arbol a on p.patrocinadora_id = a.id
    join lim on a.nivel < lim.niveles
    where a.comparte_con_patrocinadora
  )
  select a.id, a.patrocinadora_id, a.nivel
  from arbol a
  where a.id <> (select auth.uid());
$$;

create or replace function public.team_activity(p_dias integer default 30)
returns table (order_id uuid, member_id uuid, nombre text, nivel integer, pedido_el date,
  puntos integer, descuento_pct smallint, estado text, cargado_el timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  with recursive lim as (
    select private.team_depth(auth.uid()) as niveles
  ),
  arbol as (
    select p.id, 1 as nivel, p.nombre, p.comparte_con_patrocinadora, p.compartido_desde
    from public.profiles p, lim
    where p.patrocinadora_id = auth.uid() and lim.niveles >= 1
    union all
    select p.id, a.nivel + 1, p.nombre, p.comparte_con_patrocinadora, p.compartido_desde
    from public.profiles p
    join arbol a on p.patrocinadora_id = a.id
    join lim on a.nivel < lim.niveles
    where a.comparte_con_patrocinadora
  )
  select o.id, a.id, a.nombre, a.nivel, o.pedido_el, o.puntos, o.descuento_pct, o.estado,
    o.created_at
  from arbol a
  join public.orders o on o.user_id = a.id
  where a.id <> auth.uid()
    and a.comparte_con_patrocinadora
    and a.compartido_desde is not null
    and o.pedido_el >= date_trunc('month', a.compartido_desde)::date
    and o.estado <> 'cancelado'
    and o.created_at >= now() - make_interval(days => least(greatest(coalesce(p_dias, 30), 1), 90))
  order by o.created_at desc, o.id
  limit 200;
$$;

create or replace function public.team_summary(p_mes date default null)
returns table (member_id uuid, nombre text, comparte boolean, ventas_mes_centavos bigint,
  cantidad_ventas integer, meta_ventas_centavos bigint, puntos_mes bigint)
language sql
stable
security definer
set search_path = ''
as $$
  with month as (
    select date_trunc(
      'month',
      least(
        greatest(coalesce(p_mes, (now() at time zone 'America/Argentina/Buenos_Aires')::date),
                 date '2000-01-01'),
        (now() at time zone 'America/Argentina/Buenos_Aires')::date
      )
    )::date as start
  ),
  members as (
    select p.id, p.nombre, p.comparte_con_patrocinadora,
      (p.comparte_con_patrocinadora
        and p.compartido_desde is not null
        and m.start >= date_trunc('month', p.compartido_desde)::date) as visible
    from public.profiles p, month m
    where p.patrocinadora_id = auth.uid()
      and private.team_depth(auth.uid()) >= 1
  )
  select
    p.id,
    p.nombre,
    p.comparte_con_patrocinadora,
    case when p.visible then
      (select coalesce(sum(s.total_centavos), 0)::bigint from public.sales s, month m
       where s.user_id = p.id and s.estado = 'activa'
         and s.vendida_el >= m.start and s.vendida_el < (m.start + interval '1 month')::date)
    end,
    case when p.visible then
      (select count(*)::int from public.sales s, month m
       where s.user_id = p.id and s.estado = 'activa'
         and s.vendida_el >= m.start and s.vendida_el < (m.start + interval '1 month')::date)
    end,
    case when p.visible then
      (select g.ventas_centavos from public.goals g, month m where g.user_id = p.id and g.mes = m.start)
    end,
    case when p.visible then
      (select coalesce(sum(o.puntos), 0)::bigint from public.orders o, month m
       where o.user_id = p.id and o.estado <> 'cancelado'
         and o.pedido_el >= m.start and o.pedido_el < (m.start + interval '1 month')::date)
    end
  from members p
  order by p.nombre, p.id;
$$;

create or replace function public.team_tree(p_mes date default null)
returns table (member_id uuid, patrocinadora_id uuid, nivel integer, nombre text, comparte boolean,
  ventas_mes_centavos bigint, cantidad_ventas integer, meta_ventas_centavos bigint,
  puntos_mes bigint, pedidos_mes integer, descuento_mes smallint, ultimo_pedido_el date)
language sql
stable
security definer
set search_path = ''
as $$
  with recursive month as (
    select date_trunc(
      'month',
      least(
        greatest(coalesce(p_mes, (now() at time zone 'America/Argentina/Buenos_Aires')::date),
                 date '2000-01-01'),
        (now() at time zone 'America/Argentina/Buenos_Aires')::date
      )
    )::date as start
  ),
  lim as (
    select private.team_depth(auth.uid()) as niveles
  ),
  arbol as (
    select p.id, p.patrocinadora_id, 1 as nivel, p.nombre, p.comparte_con_patrocinadora,
      p.compartido_desde
    from public.profiles p, lim
    where p.patrocinadora_id = auth.uid() and lim.niveles >= 1
    union all
    select p.id, p.patrocinadora_id, a.nivel + 1, p.nombre, p.comparte_con_patrocinadora,
      p.compartido_desde
    from public.profiles p
    join arbol a on p.patrocinadora_id = a.id
    join lim on a.nivel < lim.niveles
    where a.comparte_con_patrocinadora
  ),
  members as (
    select a.*,
      (a.comparte_con_patrocinadora
        and a.compartido_desde is not null
        and m.start >= date_trunc('month', a.compartido_desde)::date) as visible,
      m.start
    from arbol a, month m
    where a.id <> auth.uid()
  )
  select
    p.id,
    p.patrocinadora_id,
    p.nivel,
    p.nombre,
    p.comparte_con_patrocinadora,
    case when p.visible then
      (select coalesce(sum(s.total_centavos), 0)::bigint from public.sales s
       where s.user_id = p.id and s.estado = 'activa'
         and s.vendida_el >= p.start and s.vendida_el < (p.start + interval '1 month')::date)
    end,
    case when p.visible then
      (select count(*)::int from public.sales s
       where s.user_id = p.id and s.estado = 'activa'
         and s.vendida_el >= p.start and s.vendida_el < (p.start + interval '1 month')::date)
    end,
    case when p.visible then
      (select g.ventas_centavos from public.goals g where g.user_id = p.id and g.mes = p.start)
    end,
    case when p.visible then
      (select coalesce(sum(o.puntos), 0)::bigint from public.orders o
       where o.user_id = p.id and o.estado <> 'cancelado'
         and o.pedido_el >= p.start and o.pedido_el < (p.start + interval '1 month')::date)
    end,
    case when p.visible then
      (select count(*)::int from public.orders o
       where o.user_id = p.id and o.estado <> 'cancelado'
         and o.pedido_el >= p.start and o.pedido_el < (p.start + interval '1 month')::date)
    end,
    case when p.visible then
      (select max(o.descuento_pct) from public.orders o
       where o.user_id = p.id and o.estado <> 'cancelado'
         and o.pedido_el >= p.start and o.pedido_el < (p.start + interval '1 month')::date)
    end,
    case when p.comparte_con_patrocinadora and p.compartido_desde is not null then
      (select max(o.pedido_el) from public.orders o
       where o.user_id = p.id and o.estado <> 'cancelado'
         and o.pedido_el >= date_trunc('month', p.compartido_desde)::date)
    end
  from members p
  order by p.nivel, p.nombre, p.id;
$$;
