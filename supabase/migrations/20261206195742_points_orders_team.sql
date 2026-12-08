-- Pedidos cargados solo con puntos, y puntos del equipo por mes.
--
--   * `register_points_order`: la consultora hace el pedido en la página oficial de su empresa y
--     acá solo anota los puntos, la fecha y una nota. Crea un pedido sin productos (los pedidos
--     sin productos no mueven stock al recibirse).
--   * `team_summary(p_mes)`: igual que antes, pero para el mes pedido (null = el actual) y con los
--     puntos del mes de cada integrante. Los puntos se ven solo si la integrante comparte, igual
--     que las ventas; cuentan los pedidos no cancelados con fecha dentro del mes.
--     Llamarla sin argumentos sigue funcionando (versiones anteriores de la app).
--   * `profiles.compartido_desde`: desde qué día comparte cada integrante. La directora solo ve
--     meses a partir de ese mes (nunca lo anterior a que se uniera o volviera a compartir). Lo
--     mantiene un trigger; el cliente no puede escribirlo (profiles solo da UPDATE de `nombre`).
--     A quienes ya compartían se les pone el mes actual: lo mismo que veía la directora hasta hoy.
--
-- Errores propios: BP002 sin sesión, BP004 puntos o fecha inválidos (los mismos de register_order).

create function public.register_points_order(
  p_puntos integer,
  p_pedido_el date default null,
  p_notas text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_hoy date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
  v_order_id uuid;
begin
  if v_user is null then
    raise exception 'Iniciá sesión para registrar el pedido.' using errcode = 'BP002';
  end if;
  if p_puntos is null or p_puntos < 0 or p_puntos > 10000000 then
    raise exception 'Los puntos deben ser un número entre 0 y 10.000.000.' using errcode = 'BP004';
  end if;
  if p_pedido_el is not null and p_pedido_el > v_hoy then
    raise exception 'La fecha del pedido no puede ser futura.' using errcode = 'BP004';
  end if;
  if p_pedido_el is not null and p_pedido_el < (v_hoy - interval '5 years')::date then
    raise exception 'La fecha del pedido es demasiado vieja.' using errcode = 'BP004';
  end if;
  if char_length(btrim(coalesce(p_notas, ''))) > 2000 then
    raise exception 'La nota puede tener hasta 2000 caracteres.' using errcode = 'BP004';
  end if;

  insert into public.orders (user_id, notas, puntos, pedido_el)
  values (v_user, nullif(btrim(p_notas), ''), p_puntos, coalesce(p_pedido_el, v_hoy))
  returning id into v_order_id;

  return v_order_id;
end;
$$;

alter table public.profiles add column compartido_desde date;

update public.profiles
set compartido_desde = date_trunc('month', now() at time zone 'America/Argentina/Buenos_Aires')::date
where comparte_con_patrocinadora;

create function private.track_team_sharing()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not new.comparte_con_patrocinadora then
    new.compartido_desde := null;
  elsif tg_op = 'INSERT'
     or not old.comparte_con_patrocinadora
     or new.patrocinadora_id is distinct from old.patrocinadora_id then
    new.compartido_desde := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
  end if;
  return new;
end;
$$;

revoke execute on function private.track_team_sharing() from public, anon, authenticated;

create trigger profiles_track_team_sharing
  before insert or update of comparte_con_patrocinadora, patrocinadora_id on public.profiles
  for each row execute function private.track_team_sharing();

drop function public.team_summary();

create function public.team_summary(p_mes date default null)
returns table (
  member_id uuid,
  nombre text,
  comparte boolean,
  ventas_mes_centavos bigint,
  cantidad_ventas integer,
  meta_ventas_centavos bigint,
  puntos_mes bigint
)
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
    -- Solo se muestran números si comparte y el mes no es anterior a cuando empezó a compartir.
    select p.id, p.nombre, p.comparte_con_patrocinadora,
      (p.comparte_con_patrocinadora
        and p.compartido_desde is not null
        and m.start >= date_trunc('month', p.compartido_desde)::date) as visible
    from public.profiles p, month m
    where p.patrocinadora_id = auth.uid()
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

revoke execute on function public.register_points_order(integer, date, text) from public, anon;
revoke execute on function public.team_summary(date) from public, anon;
grant execute on function public.register_points_order(integer, date, text) to authenticated;
grant execute on function public.team_summary(date) to authenticated;

-- Reversión (no se ejecuta; guardada por si hay que deshacer):
--   drop function public.register_points_order(integer, date, text);
--   drop function public.team_summary(date);
--   drop trigger profiles_track_team_sharing on public.profiles;
--   drop function private.track_team_sharing();
--   alter table public.profiles drop column compartido_desde;
--   (volver a crear team_summary() de 20261103030916_team.sql, con sus revoke/grant)
