-- Equipo en 3 niveles y novedades del equipo.
--
--   * `team_tree(p_mes)`: la directora ve a sus consultoras (nivel 1), a las que sumó cada una
--     (nivel 2) y a las que sumaron estas (nivel 3). Se baja un nivel solo a través de quien
--     comparte con su patrocinadora: si una consultora no comparte, su subequipo no se ve.
--     Los números de cada integrante se ven con las mismas reglas que `team_summary`: si comparte
--     y el mes no es anterior a cuando empezó a compartir. Agrega, además de ventas, meta y
--     puntos: cuántos pedidos hizo en el mes, el mayor descuento del mes y la fecha de su último
--     pedido desde que comparte.
--   * `team_activity(p_dias)`: los pedidos que cargaron las integrantes visibles en los últimos
--     p_dias días (1 a 90), del más nuevo al más viejo, con puntos, descuento y estado. Solo
--     pedidos con fecha desde que cada una comparte. Nunca clientas, deudas ni productos.
--   * `team_summary` queda igual para las versiones anteriores de la app.
--
-- Seguridad: SECURITY DEFINER (leen datos de otras usuarias), search_path vacío, el árbol parte
-- siempre de auth.uid(), y solo `authenticated` puede ejecutarlas. `join_team` ya impide ciclos;
-- igual se corta a los 3 niveles y se excluye a quien llama.

create function public.team_tree(p_mes date default null)
returns table (
  member_id uuid,
  patrocinadora_id uuid,
  nivel integer,
  nombre text,
  comparte boolean,
  ventas_mes_centavos bigint,
  cantidad_ventas integer,
  meta_ventas_centavos bigint,
  puntos_mes bigint,
  pedidos_mes integer,
  descuento_mes smallint,
  ultimo_pedido_el date
)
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
  arbol as (
    select p.id, p.patrocinadora_id, 1 as nivel, p.nombre, p.comparte_con_patrocinadora,
      p.compartido_desde
    from public.profiles p
    where p.patrocinadora_id = auth.uid()
    union all
    select p.id, p.patrocinadora_id, a.nivel + 1, p.nombre, p.comparte_con_patrocinadora,
      p.compartido_desde
    from public.profiles p
    join arbol a on p.patrocinadora_id = a.id
    where a.nivel < 3 and a.comparte_con_patrocinadora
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

create function public.team_activity(p_dias integer default 30)
returns table (
  order_id uuid,
  member_id uuid,
  nombre text,
  nivel integer,
  pedido_el date,
  puntos integer,
  descuento_pct smallint,
  estado text,
  cargado_el timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  with recursive arbol as (
    select p.id, 1 as nivel, p.nombre, p.comparte_con_patrocinadora, p.compartido_desde
    from public.profiles p
    where p.patrocinadora_id = auth.uid()
    union all
    select p.id, a.nivel + 1, p.nombre, p.comparte_con_patrocinadora, p.compartido_desde
    from public.profiles p
    join arbol a on p.patrocinadora_id = a.id
    where a.nivel < 3 and a.comparte_con_patrocinadora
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

-- Para buscar el árbol y los pedidos recientes de cada integrante.
create index if not exists profiles_patrocinadora_id_idx on public.profiles (patrocinadora_id)
  where patrocinadora_id is not null;
create index orders_user_id_created_at_idx on public.orders (user_id, created_at desc);

revoke execute on function public.team_tree(date) from public, anon;
revoke execute on function public.team_activity(integer) from public, anon;
grant execute on function public.team_tree(date) to authenticated;
grant execute on function public.team_activity(integer) to authenticated;

-- Reversión (no se ejecuta; guardada por si hay que deshacer):
--   drop function public.team_activity(integer);
--   drop function public.team_tree(date);
--   drop index if exists public.orders_user_id_created_at_idx;
--   (profiles_patrocinadora_id_idx: borrarlo solo si lo creó esta migración)
