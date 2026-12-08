-- Borrar y editar ventas; borrar pedidos.
--
-- CAMBIO DE REGLA: hasta ahora «las ventas no se borran: se anulan» y «los productos vendidos no
-- se editan ni borran» (20261103003101_sales.sql). Desde esta migración la consultora puede:
--   * Borrar una venta propia, activa o anulada (`delete_sale`). Si estaba activa se devuelve el
--     stock de sus productos (una anulada ya lo devolvió al anularse). Sus cobros y productos
--     vendidos se borran con ella (on delete cascade).
--   * Editar una venta propia activa (`update_sale`): clienta, fecha, vencimiento, notas y
--     productos. Se devuelve el stock de los productos viejos y se cargan los nuevos con los
--     mismos triggers de alta (toman nombre y costo, descuentan stock y rechazan con BG001 si no
--     alcanza). Los cobros no se tocan: se manejan desde el detalle de la venta.
--   * Borrar un pedido propio en cualquier estado (`delete_order`). Si ya estaba recibido, se
--     descuentan del stock las unidades que había sumado (sin bajar de 0, porque parte pudo
--     haberse vendido). Pendientes y cancelados no movieron stock.
-- Editar puntos, fecha y descuento de un pedido ya lo cubre `set_order_points`. Gastos y tareas
-- ya tenían UPDATE (columnas) y DELETE con RLS propia: no necesitan cambios en la base.
--
-- Seguridad: las tres funciones son SECURITY DEFINER (las tablas no dan DELETE de ventas ni de
-- productos vendidos ni de pedidos a la API, y el total y el stock no los escribe el cliente),
-- con search_path vacío; cada una verifica a mano que la fila sea de auth.uid() porque saltean
-- RLS. Sin sesión, auth.uid() es null y no encuentra nada. EXECUTE solo para `authenticated`.
-- Borrar directo con DELETE sobre public.sales sigue prohibido (solo por `delete_sale`).
--
-- Errores propios nuevos:
--   BG007  el total editado queda por debajo de lo ya cobrado
--   BG008  fecha de la venta inválida (futura o de hace más de 5 años)
-- Reusa: BG002 sin productos, BG004 venta/producto/clienta no encontrados, BG006 venta anulada,
-- BG001 stock insuficiente, BG003 saldo sin clienta (trigger diferido), BP003 pedido inexistente.
--
-- Pruebas: supabase/tests/sales_orders_edit_delete.sql (transacción con ROLLBACK). Casos:
--   1) borrar una venta activa devuelve el stock y borra cobros y productos vendidos;
--   2) borrar una venta anulada no devuelve el stock dos veces;
--   3) editar cantidades ajusta el stock en ambos sentidos y recalcula el total;
--   4) editar por debajo de lo cobrado se rechaza (BG007) sin cambiar nada;
--   5) editar dejando saldo sin clienta se rechaza (BG003); stock insuficiente (BG001);
--   6) otra usuaria (y anon) no puede borrar ni editar ventas ni pedidos ajenos;
--   7) borrar un pedido recibido descuenta stock (sin bajar de 0); uno pendiente no lo toca.

-- ---------------------------------------------------------------------------
-- delete_sale(p_sale_id)
-- ---------------------------------------------------------------------------
create function public.delete_sale(p_sale_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_estado text;
begin
  select estado into v_estado
  from public.sales
  where id = p_sale_id and user_id = v_user
  for update;
  if not found then
    raise exception 'Venta no encontrada.' using errcode = 'BG004';
  end if;

  -- Una venta anulada ya devolvió su stock al anularse: no se devuelve dos veces.
  if v_estado = 'activa' then
    update public.products p
    set stock = least(p.stock + a.cantidad, 1000000)
    from (
      select i.product_id, sum(i.cantidad)::int as cantidad
      from public.sale_items i
      where i.sale_id = p_sale_id and i.product_id is not null
      group by i.product_id
    ) a
    where p.id = a.product_id and p.user_id = v_user;
  end if;

  -- Cobros y productos vendidos se borran en cascada. Los triggers de borrado de pagos no
  -- bloquean ni ajustan nada porque la venta ya no existe cuando corre la cascada.
  delete from public.sales where id = p_sale_id and user_id = v_user;
end;
$$;

-- ---------------------------------------------------------------------------
-- update_sale(p_sale_id, p_client_id, p_vendida_el, p_vence_el, p_notas, p_items)
--   p_items: [{"product_id": uuid, "cantidad": int, "precio_centavos": bigint}, ...]
--   p_vendida_el null deja la fecha como estaba.
-- ---------------------------------------------------------------------------
create function public.update_sale(
  p_sale_id uuid,
  p_client_id uuid,
  p_vendida_el date,
  p_vence_el date,
  p_notas text,
  p_items jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_hoy date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
  s record;
  v_total bigint;
begin
  select estado, pagado_centavos into s
  from public.sales
  where id = p_sale_id and user_id = v_user
  for update;
  if not found then
    raise exception 'Venta no encontrada.' using errcode = 'BG004';
  end if;
  if s.estado <> 'activa' then
    raise exception 'Una venta anulada no se puede modificar.' using errcode = 'BG006';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'La venta necesita al menos un producto.' using errcode = 'BG002';
  end if;
  if p_vendida_el is not null and p_vendida_el > v_hoy then
    raise exception 'La fecha de la venta no puede ser futura.' using errcode = 'BG008';
  end if;
  if p_vendida_el is not null and p_vendida_el < (v_hoy - interval '5 years')::date then
    raise exception 'La fecha de la venta es demasiado vieja.' using errcode = 'BG008';
  end if;
  -- La clienta debe ser de la propia consultora (la clave foránea no mira la dueña).
  if p_client_id is not null and not exists (
    select 1 from public.clients c where c.id = p_client_id and c.user_id = v_user
  ) then
    raise exception 'Clienta no encontrada.' using errcode = 'BG004';
  end if;

  -- Total nuevo antes de tocar nada, para rechazar con un mensaje claro.
  select coalesce(sum((i ->> 'cantidad')::bigint * (i ->> 'precio_centavos')::bigint), 0)
  into v_total
  from jsonb_array_elements(p_items) as i;
  if v_total < s.pagado_centavos then
    raise exception 'El total no puede quedar por debajo de lo ya cobrado. Borrá un cobro primero.'
      using errcode = 'BG007';
  end if;

  -- 1) Devuelve el stock de los productos que tenía la venta.
  update public.products p
  set stock = least(p.stock + a.cantidad, 1000000)
  from (
    select i.product_id, sum(i.cantidad)::int as cantidad
    from public.sale_items i
    where i.sale_id = p_sale_id and i.product_id is not null
    group by i.product_id
  ) a
  where p.id = a.product_id and p.user_id = v_user;

  -- 2) Saca los productos viejos (sale_items no tiene triggers de borrado).
  delete from public.sale_items where sale_id = p_sale_id;

  -- 3) Carga los nuevos con los triggers de alta: nombre y costo del producto, descuento de
  --    stock (BG001 si no alcanza; BG004 si el producto no es suyo) y suma al total.
  insert into public.sale_items (sale_id, user_id, product_id, cantidad, precio_centavos)
  select p_sale_id, v_user, (i ->> 'product_id')::uuid, (i ->> 'cantidad')::int,
    (i ->> 'precio_centavos')::bigint
  from jsonb_array_elements(p_items) as i;

  -- 4) El trigger sumó los productos nuevos sobre el total viejo: el total pasa a ser
  --    exactamente la suma de los productos actuales. El saldo es columna generada.
  --    Saldo pendiente sin clienta lo rechaza al final el trigger diferido (BG003).
  update public.sales
  set client_id = p_client_id,
      vendida_el = coalesce(p_vendida_el, vendida_el),
      vence_el = p_vence_el,
      notas = nullif(btrim(p_notas), ''),
      total_centavos = (
        select coalesce(sum(i.cantidad::bigint * i.precio_centavos), 0)
        from public.sale_items i
        where i.sale_id = p_sale_id
      )
  where id = p_sale_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- delete_order(p_order_id)
-- ---------------------------------------------------------------------------
create function public.delete_order(p_order_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_estado text;
begin
  select estado into v_estado
  from public.orders
  where id = p_order_id and user_id = v_user
  for update;
  if not found then
    raise exception 'Ese pedido no existe.' using errcode = 'BP003';
  end if;

  -- Recibido: saca del stock lo que había sumado `receive_order` (sin bajar de 0).
  if v_estado = 'recibido' then
    update public.products p
    set stock = greatest(p.stock - s.cantidad, 0)
    from (
      select i.product_id, sum(i.cantidad)::int as cantidad
      from public.order_items i
      where i.order_id = p_order_id and i.product_id is not null
      group by i.product_id
    ) s
    where p.id = s.product_id and p.user_id = v_user;
  end if;

  -- Los renglones se borran en cascada.
  delete from public.orders where id = p_order_id and user_id = v_user;
end;
$$;

revoke execute on function public.delete_sale(uuid) from public, anon;
revoke execute on function public.update_sale(uuid, uuid, date, date, text, jsonb) from public, anon;
revoke execute on function public.delete_order(uuid) from public, anon;
grant execute on function public.delete_sale(uuid) to authenticated;
grant execute on function public.update_sale(uuid, uuid, date, date, text, jsonb) to authenticated;
grant execute on function public.delete_order(uuid) to authenticated;

-- Reversión (no se ejecuta; guardada por si hay que deshacer):
--   drop function public.delete_sale(uuid);
--   drop function public.update_sale(uuid, uuid, date, date, text, jsonb);
--   drop function public.delete_order(uuid);
