-- Cuenta corriente con precio de lista y cobros editables.
--
--   * `sale_items.precio_lista_centavos`: precio de venta del producto en el momento de vender.
--     `precio_centavos` sigue siendo lo que cobró la consultora (con su descuento). Lo llena la
--     base (el cliente no puede escribirlo). Las ventas anteriores quedan en null: no se sabe qué
--     precio de lista tenían, y la app muestra lo cobrado.
--   * `update_payment`: corrige el monto y la fecha de un cobro y recalcula lo pagado.

alter table public.sale_items
  add column precio_lista_centavos bigint
    check (precio_lista_centavos is null or precio_lista_centavos between 0 and 100000000000);

create or replace function private.sale_items_before_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  s record;
  p record;
  v_costo bigint;
begin
  select user_id, estado into s from public.sales where id = new.sale_id for update;
  if not found or s.user_id <> new.user_id then
    raise exception 'Venta no encontrada.' using errcode = 'BG004';
  end if;
  if s.estado <> 'activa' then
    raise exception 'Una venta anulada no se puede modificar.' using errcode = 'BG006';
  end if;

  select user_id, nombre, costo_centavos, precio_centavos, stock into p
  from public.products where id = new.product_id for update;
  if not found or p.user_id <> new.user_id then
    raise exception 'Producto no encontrado.' using errcode = 'BG004';
  end if;
  if p.stock < new.cantidad then
    raise exception 'Stock insuficiente de «%»: quedan %.', p.nombre, p.stock using errcode = 'BG001';
  end if;

  v_costo := private.lots_consume(new.product_id, new.cantidad);
  perform private.lots_set_internal(true);
  update public.products set stock = stock - new.cantidad where id = new.product_id;
  perform private.lots_set_internal(false);
  perform private.lots_refresh(new.product_id);

  new.nombre_producto := p.nombre;
  -- Costo por unidad: promedio de los lotes usados en esta venta.
  new.costo_centavos := round(v_costo::numeric / new.cantidad);
  -- Precio de lista del momento (lo cobrado puede ser menor por el descuento de la consultora).
  new.precio_lista_centavos := p.precio_centavos;
  return new;
end;
$$;

-- Corrige un cobro: monto y fecha. Mismas reglas que al cobrar (venta activa, sin pasarse del
-- total) y la fecha entre la venta y hoy.
create function public.update_payment(
  p_payment_id uuid,
  p_monto_centavos bigint,
  p_pagado_el date
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_hoy date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
  pay record;
  s record;
begin
  select id, sale_id, monto_centavos into pay
  from public.payments
  where id = p_payment_id and user_id = v_user;
  if not found then
    raise exception 'Cobro no encontrado.' using errcode = 'BG004';
  end if;

  select estado, vendida_el, total_centavos, pagado_centavos into s
  from public.sales
  where id = pay.sale_id and user_id = v_user
  for update;
  if not found then
    raise exception 'Venta no encontrada.' using errcode = 'BG004';
  end if;
  if s.estado <> 'activa' then
    raise exception 'Una venta anulada no se puede modificar.' using errcode = 'BG006';
  end if;

  if p_monto_centavos is null or p_monto_centavos < 1 or p_monto_centavos > 1000000000000 then
    raise exception 'Ingresá un importe válido.' using errcode = 'BG005';
  end if;
  if s.pagado_centavos - pay.monto_centavos + p_monto_centavos > s.total_centavos then
    raise exception 'El cobro no puede superar el total de la venta.' using errcode = 'BG005';
  end if;
  if p_pagado_el is null or p_pagado_el > v_hoy then
    raise exception 'La fecha del cobro no puede ser futura.' using errcode = 'BG009';
  end if;
  if p_pagado_el < s.vendida_el then
    raise exception 'La fecha del cobro no puede ser anterior a la venta.' using errcode = 'BG009';
  end if;

  update public.payments
  set monto_centavos = p_monto_centavos, pagado_el = p_pagado_el
  where id = pay.id;
  update public.sales
  set pagado_centavos = pagado_centavos - pay.monto_centavos + p_monto_centavos
  where id = pay.sale_id;
end;
$$;

revoke execute on function public.update_payment(uuid, bigint, date) from public, anon;
grant execute on function public.update_payment(uuid, bigint, date) to authenticated;

-- Reversión:
--   drop function public.update_payment(uuid, bigint, date);
--   (volver a crear sale_items_before_insert de 20261209164839_stock_lots.sql)
--   alter table public.sale_items drop column precio_lista_centavos;
