-- Descuento de cada pedido: la consultora anota con qué tramo le liquidó la empresa el pedido
-- (0, 25, 35, 40 o 45 %). Con eso la app cuenta la racha del Círculo Rosa (meses seguidos con
-- pedido con descuento) y la promoción del mes (Silver con 35 % o más, Gold con 40 % o más).
--
--   * `orders.descuento_pct` es opcional (null = todavía no lo anotó).
--   * `register_points_order` y `set_order_points` reciben `p_descuento` opcional al final.
--     En `set_order_points`, null deja el descuento como estaba: las versiones anteriores de la
--     app, que no lo mandan, siguen funcionando sin borrarlo.
--   * Se borran y se vuelven a crear (cambia la firma); dos versiones a la vez darían llamadas
--     ambiguas con parámetros con nombre.
--
-- Errores propios: BP004 descuento inválido (el mismo código de puntos o fecha inválidos).

alter table public.orders
  add column descuento_pct smallint
    check (descuento_pct is null or descuento_pct in (0, 25, 35, 40, 45));

drop function public.register_points_order(integer, date, text);

create function public.register_points_order(
  p_puntos integer,
  p_pedido_el date default null,
  p_notas text default null,
  p_descuento smallint default null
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
  if p_descuento is not null and p_descuento not in (0, 25, 35, 40, 45) then
    raise exception 'El descuento debe ser 0, 25, 35, 40 o 45 %%.' using errcode = 'BP004';
  end if;

  insert into public.orders (user_id, notas, puntos, pedido_el, descuento_pct)
  values (v_user, nullif(btrim(p_notas), ''), p_puntos, coalesce(p_pedido_el, v_hoy), p_descuento)
  returning id into v_order_id;

  return v_order_id;
end;
$$;

drop function public.set_order_points(uuid, integer, date);

create function public.set_order_points(
  p_order_id uuid,
  p_puntos integer,
  p_pedido_el date default null,
  p_descuento smallint default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hoy date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
begin
  if p_puntos is not null and (p_puntos < 0 or p_puntos > 10000000) then
    raise exception 'Los puntos deben ser un número entre 0 y 10.000.000.' using errcode = 'BP004';
  end if;
  if p_pedido_el is not null and p_pedido_el > v_hoy then
    raise exception 'La fecha del pedido no puede ser futura.' using errcode = 'BP004';
  end if;
  if p_descuento is not null and p_descuento not in (0, 25, 35, 40, 45) then
    raise exception 'El descuento debe ser 0, 25, 35, 40 o 45 %%.' using errcode = 'BP004';
  end if;

  update public.orders
  set puntos = p_puntos,
      pedido_el = coalesce(p_pedido_el, pedido_el),
      descuento_pct = coalesce(p_descuento, descuento_pct)
  where id = p_order_id and user_id = auth.uid();
  if not found then
    raise exception 'Ese pedido no existe.' using errcode = 'BP003';
  end if;
end;
$$;

revoke execute on function public.register_points_order(integer, date, text, smallint)
  from public, anon;
revoke execute on function public.set_order_points(uuid, integer, date, smallint) from public, anon;
grant execute on function public.register_points_order(integer, date, text, smallint)
  to authenticated;
grant execute on function public.set_order_points(uuid, integer, date, smallint) to authenticated;

-- Reversión (no se ejecuta; guardada por si hay que deshacer):
--   drop function public.set_order_points(uuid, integer, date, smallint);
--   drop function public.register_points_order(integer, date, text, smallint);
--   (volver a crear las versiones de 20261105173211_orders_points.sql y
--    20261206195742_points_orders_team.sql, con sus grants)
--   alter table public.orders drop column descuento_pct;
