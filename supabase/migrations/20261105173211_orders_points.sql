-- Puntos de cada pedido: los carga la consultora a mano con el valor que le muestra la página
-- oficial de su empresa, junto con la fecha en que hizo el pedido.
--
--   * `orders.puntos` es opcional (null = todavía no los cargó).
--   * `register_order` recibe puntos y fecha opcionales; la fecha no puede ser futura (BP004).
--   * `set_order_points` corrige puntos y fecha de un pedido propio, en cualquier estado.
--
-- Errores propios nuevos: BP004 puntos o fecha inválidos.

alter table public.orders
  add column puntos integer check (puntos is null or puntos between 0 and 10000000);

drop function public.register_order(text, jsonb);

create function public.register_order(
  p_notas text,
  p_items jsonb,
  p_puntos integer default null,
  p_pedido_el date default null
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
  v_count int;
  v_found int;
begin
  if v_user is null then
    raise exception 'Iniciá sesión para registrar el pedido.' using errcode = 'BP002';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'El pedido necesita al menos un producto.' using errcode = 'BP001';
  end if;
  if p_puntos is not null and (p_puntos < 0 or p_puntos > 10000000) then
    raise exception 'Los puntos deben ser un número entre 0 y 10.000.000.' using errcode = 'BP004';
  end if;
  if p_pedido_el is not null and p_pedido_el > v_hoy then
    raise exception 'La fecha del pedido no puede ser futura.' using errcode = 'BP004';
  end if;

  v_count := jsonb_array_length(p_items);
  select count(*) into v_found
  from jsonb_array_elements(p_items) as i
  join public.products p on p.id = (i ->> 'product_id')::uuid and p.user_id = v_user
  where (i ->> 'cantidad')::int between 1 and 1000000;
  if v_found <> v_count then
    raise exception 'Algún producto del pedido no existe o su cantidad no es válida.'
      using errcode = 'BP002';
  end if;

  insert into public.orders (user_id, notas, puntos, pedido_el)
  values (v_user, nullif(btrim(p_notas), ''), p_puntos, coalesce(p_pedido_el, v_hoy))
  returning id into v_order_id;

  insert into public.order_items
    (user_id, order_id, product_id, nombre_producto, cantidad, costo_centavos, precio_centavos)
  select v_user, v_order_id, p.id, p.nombre, (i ->> 'cantidad')::int, p.costo_centavos, p.precio_centavos
  from jsonb_array_elements(p_items) as i
  join public.products p on p.id = (i ->> 'product_id')::uuid and p.user_id = v_user;

  return v_order_id;
end;
$$;

create function public.set_order_points(
  p_order_id uuid,
  p_puntos integer,
  p_pedido_el date default null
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

  update public.orders
  set puntos = p_puntos, pedido_el = coalesce(p_pedido_el, pedido_el)
  where id = p_order_id and user_id = auth.uid();
  if not found then
    raise exception 'Ese pedido no existe.' using errcode = 'BP003';
  end if;
end;
$$;

revoke execute on function public.register_order(text, jsonb, integer, date) from public, anon;
revoke execute on function public.set_order_points(uuid, integer, date) from public, anon;
grant execute on function public.register_order(text, jsonb, integer, date) to authenticated;
grant execute on function public.set_order_points(uuid, integer, date) to authenticated;

-- Reversión (no se ejecuta; guardada por si hay que deshacer):
--   drop function public.set_order_points(uuid, integer, date);
--   drop function public.register_order(text, jsonb, integer, date);
--   (volver a crear register_order(text, jsonb) de 20261105154752_orders_history.sql)
--   alter table public.orders drop column puntos;
