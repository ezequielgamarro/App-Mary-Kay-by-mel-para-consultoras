-- Pedidos armados desde el catálogo, como en la página de Mary Kay, y precios del catálogo al día.
--
--   * `register_catalog_order(p_items, p_descuento, p_pedido_el, p_notas)`: la consultora elige
--     productos del catálogo y cantidades, y el descuento de ese pedido. La base calcula los
--     puntos (suma de puntos × cantidad) y el costo de cada renglón (precio al público con el
--     descuento del pedido). Si la consultora todavía no tenía el producto, se crea vinculado al
--     catálogo con stock 0; al recibir el pedido entra como un lote con ese costo
--     (ver 20261209164839_stock_lots.sql), sin mezclarse con lo comprado con otro descuento.
--     p_items: [{"sku": "10234778", "cantidad": 2}, ...] (un SKU repetido se suma).
--   * `order_items.catalogo_sku` y `order_items.puntos` (por unidad) guardan de dónde salió el
--     renglón, para mostrar el detalle del pedido como en la página.
--   * `apply_catalog_update(p_items)`: solo para el servidor (service_role). Actualiza precio,
--     puntos, nombre, foto y si sigue a la venta de cada SKU, agrega los nuevos y marca como no
--     activos los que ya no están. El precio de venta de los productos de las consultoras
--     vinculados a un SKU sigue al precio del catálogo; el costo no (queda en sus lotes).
--     p_items: [{"sku","nombre","tono","categoria","precio_centavos","puntos","imagen_url",
--     "es_set","nuevo"}, ...] con el catálogo completo del mes.
--   * `profiles.circulo_rosa_mes` / `circulo_rosa_ref`: «en tal mes iba por el mes N» del Círculo
--     Rosa, para quienes empezaron antes de usar la app. `set_circulo_rosa(p_mes)` lo guarda para
--     el mes actual (null lo borra).
--
-- Errores propios: BP001 sin productos, BP002 producto del catálogo inexistente o cantidad
-- inválida, BP004 descuento, fecha o nota inválidos (los mismos de los otros pedidos);
-- BC001 catálogo vacío o inválido; BR001 mes del Círculo Rosa inválido.

alter table public.order_items
  add column catalogo_sku text references public.catalog_products (sku) on delete set null,
  add column puntos integer check (puntos is null or puntos between 0 and 1000000);

create index order_items_catalogo_sku_idx on public.order_items (catalogo_sku)
  where catalogo_sku is not null;

-- Mismo nombre que arma la app (`catalogProductName`): «Nombre – Tono», hasta 120 caracteres.
create function private.catalog_product_name(p_nombre text, p_tono text) returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when char_length(full_name) <= 120 then full_name
    else left(full_name, 119) || '…'
  end
  from (select case when p_tono is null then p_nombre else p_nombre || ' – ' || p_tono end
        as full_name) f;
$$;

create function public.register_catalog_order(
  p_items jsonb,
  p_descuento smallint,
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
  v_pedidos int;
  v_validos int;
  v_puntos bigint;
begin
  if v_user is null then
    raise exception 'Iniciá sesión para registrar el pedido.' using errcode = 'BP002';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'El pedido necesita al menos un producto.' using errcode = 'BP001';
  end if;
  if jsonb_array_length(p_items) > 500 then
    raise exception 'El pedido puede tener hasta 500 renglones.' using errcode = 'BP002';
  end if;
  if p_descuento is null or p_descuento not in (0, 25, 35, 40, 45) then
    raise exception 'El descuento debe ser 0, 25, 35, 40 o 45 %%.' using errcode = 'BP004';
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
  if exists (
    select 1 from jsonb_array_elements(p_items) i
    where jsonb_typeof(i) <> 'object'
      or jsonb_typeof(i -> 'sku') <> 'string'
      or jsonb_typeof(i -> 'cantidad') <> 'number'
      or (i ->> 'cantidad') !~ '^[0-9]{1,6}$'
  ) then
    raise exception 'Algún producto del pedido no existe o su cantidad no es válida.'
      using errcode = 'BP002';
  end if;

  create temporary table pedido_tmp on commit drop as
  select i ->> 'sku' as sku, sum((i ->> 'cantidad')::int)::int as cantidad
  from jsonb_array_elements(p_items) as i
  group by 1;

  select count(*) into v_pedidos from pedido_tmp;
  select count(*) into v_validos
  from pedido_tmp t
  join public.catalog_products c on c.sku = t.sku
  where t.cantidad between 1 and 10000;
  if v_validos <> v_pedidos then
    drop table pedido_tmp;
    raise exception 'Algún producto del pedido no existe o su cantidad no es válida.'
      using errcode = 'BP002';
  end if;

  -- Los productos que todavía no tenía, vinculados al catálogo y sin unidades (entran al recibir).
  insert into public.products
    (user_id, nombre, costo_centavos, precio_centavos, stock, stock_minimo, catalogo_sku)
  select v_user, private.catalog_product_name(c.nombre, c.tono),
    round(c.precio_centavos * (100 - p_descuento) / 100.0)::bigint, c.precio_centavos, 0, 1, c.sku
  from pedido_tmp t
  join public.catalog_products c on c.sku = t.sku
  where not exists (
    select 1 from public.products p where p.user_id = v_user and p.catalogo_sku = c.sku
  )
  on conflict do nothing;

  select coalesce(sum(t.cantidad::bigint * coalesce(c.puntos, 0)), 0) into v_puntos
  from pedido_tmp t
  join public.catalog_products c on c.sku = t.sku;

  insert into public.orders (user_id, notas, puntos, pedido_el, descuento_pct)
  values (v_user, nullif(btrim(p_notas), ''), least(v_puntos, 10000000)::int,
          coalesce(p_pedido_el, v_hoy), p_descuento)
  returning id into v_order_id;

  insert into public.order_items
    (user_id, order_id, product_id, nombre_producto, cantidad, costo_centavos, precio_centavos,
     catalogo_sku, puntos)
  select v_user, v_order_id, p.id, p.nombre, t.cantidad,
    round(c.precio_centavos * (100 - p_descuento) / 100.0)::bigint, c.precio_centavos,
    c.sku, c.puntos
  from pedido_tmp t
  join public.catalog_products c on c.sku = t.sku
  join public.products p on p.user_id = v_user and p.catalogo_sku = c.sku;

  drop table pedido_tmp;
  return v_order_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- apply_catalog_update: solo el servidor (función programada) la puede llamar.
-- ---------------------------------------------------------------------------
create function public.apply_catalog_update(p_items jsonb)
returns table (actualizados integer, nuevos integer, retirados integer, productos_repreciados integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actualizados int;
  v_nuevos int;
  v_retirados int;
  v_repreciados int;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) < 50 then
    -- Menos de 50 productos es casi seguro una lectura fallida: no se retira medio catálogo.
    raise exception 'El catálogo recibido está vacío o incompleto.' using errcode = 'BC001';
  end if;

  create temporary table catalogo_tmp on commit drop as
  select distinct on (i ->> 'sku')
    i ->> 'sku' as sku,
    btrim(i ->> 'nombre') as nombre,
    nullif(btrim(i ->> 'tono'), '') as tono,
    i ->> 'categoria' as categoria,
    (i ->> 'precio_centavos')::bigint as precio_centavos,
    (i ->> 'puntos')::int as puntos,
    nullif(i ->> 'imagen_url', '') as imagen_url,
    coalesce((i ->> 'es_set')::boolean, false) as es_set,
    coalesce((i ->> 'nuevo')::boolean, false) as nuevo
  from jsonb_array_elements(p_items) as i
  order by i ->> 'sku';

  -- Las restricciones de catalog_products validan cada campo; si algo no cumple, no se aplica nada.
  with up as (
    insert into public.catalog_products as c
      (sku, nombre, tono, categoria, precio_centavos, puntos, imagen_url, es_set, nuevo, activo,
       updated_at)
    select sku, nombre, tono, categoria, precio_centavos, puntos, imagen_url, es_set, nuevo, true,
      now()
    from catalogo_tmp
    on conflict (sku) do update
    set nombre = excluded.nombre,
        tono = excluded.tono,
        categoria = excluded.categoria,
        precio_centavos = excluded.precio_centavos,
        puntos = excluded.puntos,
        imagen_url = coalesce(excluded.imagen_url, c.imagen_url),
        es_set = excluded.es_set,
        nuevo = excluded.nuevo,
        activo = true,
        updated_at = now()
    returning (xmax = 0) as insertado
  )
  select count(*) filter (where not insertado), count(*) filter (where insertado)
  into v_actualizados, v_nuevos
  from up;

  update public.catalog_products c
  set activo = false, updated_at = now()
  where c.activo and not exists (select 1 from catalogo_tmp t where t.sku = c.sku);
  get diagnostics v_retirados = row_count;

  update public.products p
  set precio_centavos = c.precio_centavos
  from public.catalog_products c
  where p.catalogo_sku = c.sku and c.activo and p.precio_centavos <> c.precio_centavos;
  get diagnostics v_repreciados = row_count;

  drop table catalogo_tmp;
  return query select v_actualizados, v_nuevos, v_retirados, v_repreciados;
end;
$$;

-- ---------------------------------------------------------------------------
-- Círculo Rosa: «este mes voy por el mes N».
-- ---------------------------------------------------------------------------
alter table public.profiles
  add column circulo_rosa_mes smallint
    check (circulo_rosa_mes is null or circulo_rosa_mes between 1 and 120),
  add column circulo_rosa_ref date,
  add constraint profiles_circulo_rosa_completo
    check ((circulo_rosa_mes is null) = (circulo_rosa_ref is null));

create function public.set_circulo_rosa(p_mes smallint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Iniciá sesión.' using errcode = 'BR001';
  end if;
  if p_mes is not null and (p_mes < 1 or p_mes > 120) then
    raise exception 'El mes del Círculo Rosa debe ser entre 1 y 120.' using errcode = 'BR001';
  end if;
  update public.profiles
  set circulo_rosa_mes = p_mes,
      circulo_rosa_ref = case when p_mes is null then null else
        date_trunc('month', now() at time zone 'America/Argentina/Buenos_Aires')::date end
  where id = auth.uid();
end;
$$;

revoke execute on function private.catalog_product_name(text, text) from public, anon, authenticated, service_role;
revoke execute on function public.register_catalog_order(jsonb, smallint, date, text) from public, anon;
revoke execute on function public.apply_catalog_update(jsonb) from public, anon, authenticated;
revoke execute on function public.set_circulo_rosa(smallint) from public, anon;
grant execute on function public.register_catalog_order(jsonb, smallint, date, text) to authenticated;
grant execute on function public.apply_catalog_update(jsonb) to service_role;
grant execute on function public.set_circulo_rosa(smallint) to authenticated;

-- Reversión (no se ejecuta; guardada por si hay que deshacer):
--   drop function public.set_circulo_rosa(smallint);
--   alter table public.profiles drop constraint profiles_circulo_rosa_completo,
--     drop column circulo_rosa_ref, drop column circulo_rosa_mes;
--   drop function public.apply_catalog_update(jsonb);
--   drop function public.register_catalog_order(jsonb, smallint, date, text);
--   drop function private.catalog_product_name(text, text);
--   alter table public.order_items drop column puntos, drop column catalogo_sku;
