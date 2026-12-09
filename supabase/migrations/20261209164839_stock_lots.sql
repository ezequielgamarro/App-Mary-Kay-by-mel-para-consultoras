-- Puntos del catálogo y stock por lotes.
--
-- Puntos: cada producto del catálogo trae los puntos que muestra la página de pedidos de Mary Kay
-- (tomados el 2026-12-09). Con eso la app calcula los puntos del pedido mientras se eligen productos.
--
-- Lotes: cada vez que entran unidades (un pedido recibido, una carga a mano con su descuento, el
-- stock que ya tenía) queda un lote con su propio costo. Así un labial comprado al 25 % y otro al
-- 40 % no se mezclan: al vender se usa primero el lote más viejo (FIFO) y el costo de la venta es
-- el de esas unidades.
--
--   * `stock_lots`: solo lectura para la app; lo escriben funciones y triggers de la base.
--   * `products.stock` sigue siendo la existencia y la suma de `restante` de sus lotes. Cualquier
--     cambio de `stock` que no venga de las funciones de lotes se refleja solo:
--       - si baja (venta, − desde el catálogo, edición), se descuenta del lote más viejo;
--       - si sube (venta anulada, borrada o editada, + o edición), vuelve primero a los lotes de
--         donde salió (el más nuevo con lugar) y lo que sobra queda en un lote «ajuste» con el
--         costo actual del producto.
--   * `products.costo_centavos` pasa a ser el costo de la próxima unidad que se vende (la del
--     lote más viejo con unidades). Mientras haya lotes con unidades, la app no lo puede cambiar
--     directo: se corrige el lote (`set_lot_cost`).
--   * `products.valor_costo_centavos`: lo que se pagó por las unidades que quedan (suma de los
--     lotes). Lo mantiene la base.
--   * `add_stock`: suma unidades con el descuento con que se compraron (o un costo escrito a mano).
--   * `receive_order`: crea un lote por producto con el costo y el descuento de ese pedido.
--   * `delete_order` de un pedido recibido saca solo lo que queda de sus lotes.
--   * Lo que cada consultora ya tenía queda en un lote «inicial» con el costo de hoy.
--
-- Las funciones internas avisan a los triggers con `app.lots_internal = on` (local a la
-- transacción) para no descontar ni sumar dos veces.
--
-- Errores propios: BS001 producto o lote no encontrado, BS002 cantidad, costo o descuento inválidos.

alter table public.catalog_products
  add column puntos integer check (puntos is null or puntos between 0 and 1000000);

update public.catalog_products c
set puntos = v.puntos
from (values
  ('10234778', 32),
  ('10210526', 45),
  ('10264905', 60),
  ('10177899', 58),
  ('10177906', 58),
  ('10177902', 58),
  ('10177904', 58),
  ('10235677', 78),
  ('10234520', 35),
  ('10072682', 28),
  ('10227734', 73),
  ('10201374', 33),
  ('10201376', 33),
  ('10243392', 120),
  ('10257268', 120),
  ('10241296', 51),
  ('10138754', 20),
  ('10217408', 40),
  ('10179024', 22),
  ('10235675', 62),
  ('10201395', 30),
  ('10254268', 55),
  ('10088897', 185),
  ('10197545', 51),
  ('10264903', 70),
  ('10190660', 45),
  ('10254231', 40),
  ('10254234', 40),
  ('10201304', 31),
  ('10201340', 31),
  ('10219859', 47),
  ('10219506', 65),
  ('10243384', 140),
  ('10234780', 40),
  ('10217391', 50),
  ('10217393', 50),
  ('10234061', 64),
  ('10094148', 48),
  ('10235578', 48),
  ('10224657', 57),
  ('10198715', 53),
  ('10235072', 68),
  ('10264907', 80),
  ('10237288', 56),
  ('10210472', 46),
  ('10242163', 102),
  ('10242161', 90),
  ('10242162', 90),
  ('10166083', 99),
  ('10230504', 124),
  ('10230502', 124),
  ('10228206', 232),
  ('10228205', 232),
  ('10228204', 192),
  ('10228203', 192),
  ('10272981', 107),
  ('10236759', 520),
  ('10171886', 150),
  ('10201384', 30),
  ('10255851', 38),
  ('10244809', 22),
  ('10244808', 22),
  ('10244810', 22),
  ('10244807', 22),
  ('10252875', 25),
  ('10252873', 25),
  ('10252874', 25),
  ('10105373', 38),
  ('10169002', 38),
  ('10169004', 38),
  ('10105367', 38),
  ('10105368', 38),
  ('10105371', 38),
  ('10169003', 38),
  ('10210807', 45),
  ('10210809', 45),
  ('10219479', 45),
  ('10210786', 45),
  ('10210788', 45),
  ('10210789', 45),
  ('10210803', 45),
  ('10210804', 45),
  ('10210805', 45),
  ('10210794', 45),
  ('10210796', 45),
  ('10210797', 45),
  ('10210798', 45),
  ('10210799', 45),
  ('10210801', 45),
  ('10210802', 45),
  ('10210754', 45),
  ('10210756', 45),
  ('10219466', 45),
  ('10210734', 45),
  ('10210736', 45),
  ('10210737', 45),
  ('10210750', 45),
  ('10210751', 45),
  ('10210752', 45),
  ('10210742', 45),
  ('10210744', 45),
  ('10210745', 45),
  ('10210746', 45),
  ('10210747', 45),
  ('10210748', 45),
  ('10210749', 45),
  ('10176350', 40),
  ('10176352', 40),
  ('10176413', 40),
  ('10176414', 40),
  ('10176349', 40),
  ('10176347', 40),
  ('10268609', 40),
  ('10268606', 40),
  ('10176338', 40),
  ('10176339', 40),
  ('10176340', 40),
  ('10176346', 40),
  ('10268607', 40),
  ('10176345', 40),
  ('10176335', 40),
  ('10249006', 25),
  ('10249011', 25),
  ('10153475', 25),
  ('10249013', 25),
  ('10249014', 25),
  ('10153484', 25),
  ('10128063', 35),
  ('10122325', 25),
  ('10122320', 35),
  ('10131348', 100),
  ('10123805', 50),
  ('10214615', 20),
  ('10211391', 27),
  ('10210477', 27),
  ('10210478', 27),
  ('10210479', 27),
  ('10210480', 27),
  ('10120915', 35),
  ('10120688', 35),
  ('10120690', 35),
  ('10141205', 36),
  ('10201244', 35),
  ('10239463', 19),
  ('10239465', 19),
  ('10239464', 19),
  ('10223644', 19),
  ('10223645', 19),
  ('10189858', 35),
  ('10185845', 30),
  ('10185846', 30),
  ('10189857', 35),
  ('10189854', 35),
  ('10268643', 32),
  ('10268641', 32),
  ('10268642', 32),
  ('10134452', 7),
  ('10114898', 19),
  ('10218064', 20),
  ('10125033', 25),
  ('10125035', 25),
  ('10233594', 35),
  ('10252260', 25),
  ('10222441', 22),
  ('10222448', 22),
  ('10222450', 22),
  ('10222445', 22),
  ('10222454', 22),
  ('10155207', 30),
  ('10249163', 30),
  ('10249155', 30),
  ('10127615', 22),
  ('10127613', 22),
  ('10127612', 22),
  ('10158409', 16),
  ('10158406', 16),
  ('10158408', 16),
  ('10158407', 16),
  ('10089644', 25),
  ('10089642', 25),
  ('10089645', 25),
  ('10089646', 25),
  ('10089647', 25),
  ('10094608', 25),
  ('10094610', 25),
  ('10094611', 25),
  ('10094638', 25),
  ('10094640', 25),
  ('10094634', 25),
  ('10190729', 25),
  ('10190725', 25),
  ('10190726', 25),
  ('10190730', 25),
  ('10176055', 25),
  ('10190731', 25),
  ('10176053', 25),
  ('10176054', 25),
  ('10176052', 25),
  ('10190728', 25),
  ('10191232', 50),
  ('10238956', 22),
  ('10238957', 50),
  ('10191325', 50),
  ('10092105', 50),
  ('10238345', 50),
  ('10049293', 36),
  ('10235970', 85),
  ('10235969', 85),
  ('10175894', 46),
  ('10175896', 46),
  ('10252257', 25),
  ('10060182', 59),
  ('10233086', 45),
  ('10252248', 20),
  ('10252249', 20),
  ('10252251', 20),
  ('10272982', 38),
  ('10272983', 38),
  ('10272984', 38),
  ('10272985', 38),
  ('10107305', 140),
  ('10250180', 13),
  ('10250182', 13),
  ('10250183', 13),
  ('10250184', 13),
  ('10250185', 13),
  ('10250186', 13),
  ('10250191', 13),
  ('10250193', 13),
  ('10250194', 13),
  ('10250195', 13),
  ('10088632', 28),
  ('10162408', 53),
  ('10162443', 53),
  ('10162409', 53),
  ('10162416', 53),
  ('10186363', 20),
  ('10159526', 40),
  ('10090638', 80),
  ('10219890', 58),
  ('10176420', 58),
  ('10128189', 55),
  ('10166388', 55),
  ('10142268', 45),
  ('10197360', 45),
  ('10202065', 58),
  ('10175580', 52),
  ('10260893', 65),
  ('10234335', 55),
  ('10108880', 58),
  ('10242330', 52),
  ('10253443', 55),
  ('10240072', 62),
  ('10114198', 58),
  ('10102314', 58),
  ('10268025', 65),
  ('10082847', 58),
  ('10097118', 45),
  ('10261066', 55),
  ('10074132', 58),
  ('10131288', 58),
  ('10223798', 58),
  ('10261067', 58),
  ('10261064', 58),
  ('10130483', 58),
  ('10124843', 55),
  ('10104971', 55)
) as v (sku, puntos)
where c.sku = v.sku;

create table public.stock_lots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  order_id uuid references public.orders (id) on delete set null,
  origen text not null check (origen in ('inicial', 'manual', 'pedido', 'ajuste')),
  cantidad integer not null check (cantidad between 1 and 1000000),
  restante integer not null check (restante between 0 and 1000000),
  costo_centavos bigint not null check (costo_centavos between 0 and 100000000000),
  descuento_pct smallint check (descuento_pct is null or descuento_pct in (0, 25, 35, 40, 45)),
  created_at timestamptz not null default clock_timestamp(),
  constraint stock_lots_restante_hasta_cantidad check (restante <= cantidad)
);

create index stock_lots_product_id_created_at_idx on public.stock_lots (product_id, created_at, id);
create index stock_lots_user_id_idx on public.stock_lots (user_id);
create index stock_lots_order_id_idx on public.stock_lots (order_id) where order_id is not null;

revoke all on public.stock_lots from anon, authenticated;
grant select on public.stock_lots to authenticated;

alter table public.stock_lots enable row level security;

create policy stock_lots_select_propios on public.stock_lots
  for select to authenticated using ((select auth.uid()) = user_id);

alter table public.products
  add column valor_costo_centavos bigint not null default 0 check (valor_costo_centavos >= 0);

-- ---------------------------------------------------------------------------
-- Funciones internas (sin EXECUTE para la API)
-- ---------------------------------------------------------------------------

create function private.lots_internal() returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce(current_setting('app.lots_internal', true), '') = 'on';
$$;

create function private.lots_set_internal(p_on boolean) returns void
language sql
set search_path = ''
as $$
  select set_config('app.lots_internal', case when p_on then 'on' else 'off' end, true);
$$;

-- Costo de la próxima unidad y valor al costo de lo que queda.
create function private.lots_refresh(p_product uuid) returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.lots_set_internal(true);
  update public.products p
  set costo_centavos = coalesce(
        (select l.costo_centavos from public.stock_lots l
         where l.product_id = p.id and l.restante > 0
         order by l.created_at, l.id limit 1),
        p.costo_centavos),
      valor_costo_centavos = coalesce(
        (select sum(l.restante::bigint * l.costo_centavos) from public.stock_lots l
         where l.product_id = p.id and l.restante > 0),
        0)
  where p.id = p_product;
  perform private.lots_set_internal(false);
end;
$$;

-- Saca unidades de los lotes, del más viejo al más nuevo. Devuelve lo que costaron; si los lotes
-- no alcanzan, el resto se valúa al costo actual del producto.
create function private.lots_consume(p_product uuid, p_qty integer) returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_left integer := p_qty;
  v_total bigint := 0;
  v_take integer;
  l record;
begin
  for l in
    select id, restante, costo_centavos from public.stock_lots
    where product_id = p_product and restante > 0
    order by created_at, id
    for update
  loop
    exit when v_left <= 0;
    v_take := least(l.restante, v_left);
    update public.stock_lots set restante = restante - v_take where id = l.id;
    v_total := v_total + v_take::bigint * l.costo_centavos;
    v_left := v_left - v_take;
  end loop;
  if v_left > 0 then
    v_total := v_total + v_left::bigint *
      (select costo_centavos from public.products where id = p_product);
  end if;
  return v_total;
end;
$$;

-- Devuelve unidades a los lotes de donde salieron (el más nuevo con lugar primero, que es el
-- inverso de sacar del más viejo). Lo que no entra queda en un lote «ajuste» al costo actual.
create function private.lots_refill(p_product uuid, p_qty integer) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_left integer := p_qty;
  v_put integer;
  l record;
  p record;
begin
  for l in
    select id, cantidad - restante as lugar from public.stock_lots
    where product_id = p_product and restante < cantidad
    order by created_at desc, id desc
    for update
  loop
    exit when v_left <= 0;
    v_put := least(l.lugar, v_left);
    update public.stock_lots set restante = restante + v_put where id = l.id;
    v_left := v_left - v_put;
  end loop;
  if v_left > 0 then
    select user_id, costo_centavos into p from public.products where id = p_product;
    insert into public.stock_lots (user_id, product_id, origen, cantidad, restante, costo_centavos)
    values (p.user_id, p_product, 'ajuste', v_left, v_left, p.costo_centavos);
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Triggers de products
-- ---------------------------------------------------------------------------

-- Alta con unidades (a mano, desde el catálogo o importando un Excel): un lote con ese costo.
create function private.products_after_insert_lot() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.stock_lots (user_id, product_id, origen, cantidad, restante, costo_centavos)
  values (new.user_id, new.id, 'manual', new.stock, new.stock, new.costo_centavos);
  update public.products
  set valor_costo_centavos = new.stock::bigint * new.costo_centavos
  where id = new.id;
  return null;
end;
$$;

create trigger products_after_insert_lot
  after insert on public.products
  for each row
  when (new.stock > 0)
  execute function private.products_after_insert_lot();

-- Cambios de stock que no vienen de las funciones de lotes.
create function private.products_after_stock_change() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if private.lots_internal() then
    return null;
  end if;
  if new.stock < old.stock then
    perform private.lots_consume(new.id, old.stock - new.stock);
  else
    perform private.lots_refill(new.id, new.stock - old.stock);
  end if;
  perform private.lots_refresh(new.id);
  return null;
end;
$$;

create trigger products_after_stock_change
  after update of stock on public.products
  for each row
  when (old.stock is distinct from new.stock)
  execute function private.products_after_stock_change();

-- Con lotes con unidades, el costo lo dicen los lotes: la app no lo cambia directo.
create function private.products_keep_lot_cost() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.costo_centavos is distinct from old.costo_centavos
     and not private.lots_internal()
     and exists (
       select 1 from public.stock_lots l where l.product_id = new.id and l.restante > 0
     ) then
    new.costo_centavos := old.costo_centavos;
  end if;
  return new;
end;
$$;

create trigger products_keep_lot_cost
  before update of costo_centavos on public.products
  for each row execute function private.products_keep_lot_cost();

-- ---------------------------------------------------------------------------
-- Ventas: el costo de cada producto vendido sale de los lotes que se usan.
-- (Misma función de 20261103003101_sales.sql; cambia solo el descuento de stock y el costo.)
-- ---------------------------------------------------------------------------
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

  select user_id, nombre, costo_centavos, stock into p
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
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Pedidos: recibir crea lotes con el costo y el descuento del pedido.
-- ---------------------------------------------------------------------------
create or replace function public.receive_order(p_order_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_descuento smallint;
  v_product uuid;
begin
  update public.orders set estado = 'recibido'
  where id = p_order_id and user_id = v_user and estado = 'pendiente'
  returning descuento_pct into v_descuento;
  if not found then
    raise exception 'Ese pedido no existe o ya no está pendiente.' using errcode = 'BP003';
  end if;

  insert into public.stock_lots
    (user_id, product_id, order_id, origen, cantidad, restante, costo_centavos, descuento_pct)
  select v_user, i.product_id, p_order_id, 'pedido',
    least(sum(i.cantidad), 1000000)::int, least(sum(i.cantidad), 1000000)::int,
    i.costo_centavos, v_descuento
  from public.order_items i
  join public.products p on p.id = i.product_id and p.user_id = v_user
  where i.order_id = p_order_id and i.user_id = v_user
  group by i.product_id, i.costo_centavos;

  perform private.lots_set_internal(true);
  update public.products p
  set stock = least(p.stock + s.cantidad, 1000000)
  from (
    select product_id, sum(cantidad)::int as cantidad
    from public.order_items
    where order_id = p_order_id and user_id = v_user and product_id is not null
    group by product_id
  ) s
  where p.id = s.product_id and p.user_id = v_user;
  perform private.lots_set_internal(false);

  for v_product in
    select distinct product_id from public.order_items
    where order_id = p_order_id and user_id = v_user and product_id is not null
  loop
    perform private.lots_refresh(v_product);
  end loop;
end;
$$;

-- Borrar un pedido recibido saca lo que queda de sus lotes (lo vendido ya salió). Los pedidos
-- recibidos antes de los lotes no tienen lotes propios: se descuenta como antes, del más viejo.
create or replace function public.delete_order(p_order_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_estado text;
  v_product uuid;
begin
  select estado into v_estado
  from public.orders
  where id = p_order_id and user_id = v_user
  for update;
  if not found then
    raise exception 'Ese pedido no existe.' using errcode = 'BP003';
  end if;

  if v_estado = 'recibido' then
    if exists (select 1 from public.stock_lots where order_id = p_order_id and user_id = v_user) then
      perform private.lots_set_internal(true);
      update public.products p
      set stock = greatest(p.stock - s.restante, 0)
      from (
        select product_id, sum(restante)::int as restante
        from public.stock_lots
        where order_id = p_order_id and user_id = v_user
        group by product_id
      ) s
      where p.id = s.product_id and p.user_id = v_user;
      perform private.lots_set_internal(false);

      for v_product in
        delete from public.stock_lots
        where order_id = p_order_id and user_id = v_user
        returning product_id
      loop
        perform private.lots_refresh(v_product);
      end loop;
    else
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
  end if;

  delete from public.orders where id = p_order_id and user_id = v_user;
end;
$$;

-- ---------------------------------------------------------------------------
-- add_stock: suma unidades con el descuento con que se compraron.
--   Costo por unidad: p_costo_centavos si viene; si no, el precio (del catálogo si el producto
--   está vinculado, o el del producto) con el descuento; sin ninguno de los dos, el costo actual.
-- ---------------------------------------------------------------------------
create function public.add_stock(
  p_product_id uuid,
  p_cantidad integer,
  p_descuento smallint default null,
  p_costo_centavos bigint default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  p record;
  v_costo bigint;
begin
  if p_cantidad is null or p_cantidad < 1 or p_cantidad > 1000000 then
    raise exception 'La cantidad debe ser entre 1 y 1.000.000.' using errcode = 'BS002';
  end if;
  if p_descuento is not null and p_descuento not in (0, 25, 35, 40, 45) then
    raise exception 'El descuento debe ser 0, 25, 35, 40 o 45 %%.' using errcode = 'BS002';
  end if;
  if p_costo_centavos is not null and (p_costo_centavos < 0 or p_costo_centavos > 100000000000) then
    raise exception 'El costo no es válido.' using errcode = 'BS002';
  end if;

  select pr.id, pr.stock, pr.costo_centavos, pr.precio_centavos, c.precio_centavos as precio_catalogo
  into p
  from public.products pr
  left join public.catalog_products c on c.sku = pr.catalogo_sku
  where pr.id = p_product_id and pr.user_id = v_user
  for update of pr;
  if not found then
    raise exception 'Producto no encontrado.' using errcode = 'BS001';
  end if;
  if p.stock + p_cantidad > 1000000 then
    raise exception 'No se puede tener más de 1.000.000 de unidades.' using errcode = 'BS002';
  end if;

  v_costo := coalesce(
    p_costo_centavos,
    case when p_descuento is not null
      then round(coalesce(p.precio_catalogo, p.precio_centavos) * (100 - p_descuento) / 100.0)::bigint
    end,
    p.costo_centavos);

  insert into public.stock_lots
    (user_id, product_id, origen, cantidad, restante, costo_centavos, descuento_pct)
  values (v_user, p_product_id, 'manual', p_cantidad, p_cantidad, v_costo, p_descuento);

  perform private.lots_set_internal(true);
  update public.products set stock = stock + p_cantidad where id = p_product_id;
  perform private.lots_set_internal(false);
  perform private.lots_refresh(p_product_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- set_lot_cost: corrige el costo de un lote (por ejemplo, el «inicial» con el costo de hoy).
--   Igual que add_stock: costo escrito o precio con descuento.
-- ---------------------------------------------------------------------------
create function public.set_lot_cost(
  p_lot_id uuid,
  p_descuento smallint default null,
  p_costo_centavos bigint default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  l record;
  v_costo bigint;
begin
  if p_descuento is null and p_costo_centavos is null then
    raise exception 'Elegí un descuento o escribí el costo.' using errcode = 'BS002';
  end if;
  if p_descuento is not null and p_descuento not in (0, 25, 35, 40, 45) then
    raise exception 'El descuento debe ser 0, 25, 35, 40 o 45 %%.' using errcode = 'BS002';
  end if;
  if p_costo_centavos is not null and (p_costo_centavos < 0 or p_costo_centavos > 100000000000) then
    raise exception 'El costo no es válido.' using errcode = 'BS002';
  end if;

  select l2.id, l2.product_id, pr.precio_centavos, c.precio_centavos as precio_catalogo
  into l
  from public.stock_lots l2
  join public.products pr on pr.id = l2.product_id and pr.user_id = v_user
  left join public.catalog_products c on c.sku = pr.catalogo_sku
  where l2.id = p_lot_id and l2.user_id = v_user
  for update of l2;
  if not found then
    raise exception 'Lote no encontrado.' using errcode = 'BS001';
  end if;

  v_costo := coalesce(
    p_costo_centavos,
    round(coalesce(l.precio_catalogo, l.precio_centavos) * (100 - p_descuento) / 100.0)::bigint);

  update public.stock_lots
  set costo_centavos = v_costo,
      descuento_pct = case when p_costo_centavos is null then p_descuento else null end
  where id = p_lot_id;
  perform private.lots_refresh(l.product_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- Lo que ya tenía cada consultora: un lote «inicial» con el costo de hoy.
-- ---------------------------------------------------------------------------
insert into public.stock_lots (user_id, product_id, origen, cantidad, restante, costo_centavos)
select user_id, id, 'inicial', stock, stock, costo_centavos
from public.products
where stock > 0;

update public.products
set valor_costo_centavos = stock::bigint * costo_centavos
where stock > 0;

-- Permisos
revoke execute on function private.lots_internal() from public, anon, authenticated, service_role;
revoke execute on function private.lots_set_internal(boolean) from public, anon, authenticated, service_role;
revoke execute on function private.lots_refresh(uuid) from public, anon, authenticated, service_role;
revoke execute on function private.lots_consume(uuid, integer) from public, anon, authenticated, service_role;
revoke execute on function private.lots_refill(uuid, integer) from public, anon, authenticated, service_role;
revoke execute on function private.products_after_insert_lot() from public, anon, authenticated, service_role;
revoke execute on function private.products_after_stock_change() from public, anon, authenticated, service_role;
revoke execute on function private.products_keep_lot_cost() from public, anon, authenticated, service_role;

revoke execute on function public.add_stock(uuid, integer, smallint, bigint) from public, anon;
revoke execute on function public.set_lot_cost(uuid, smallint, bigint) from public, anon;
grant execute on function public.add_stock(uuid, integer, smallint, bigint) to authenticated;
grant execute on function public.set_lot_cost(uuid, smallint, bigint) to authenticated;

-- Reversión (no se ejecuta; guardada por si hay que deshacer):
--   drop function public.set_lot_cost(uuid, smallint, bigint);
--   drop function public.add_stock(uuid, integer, smallint, bigint);
--   drop trigger products_keep_lot_cost on public.products;
--   drop trigger products_after_stock_change on public.products;
--   drop trigger products_after_insert_lot on public.products;
--   drop function private.products_keep_lot_cost(), private.products_after_stock_change(),
--     private.products_after_insert_lot(), private.lots_refill(uuid, integer),
--     private.lots_consume(uuid, integer), private.lots_refresh(uuid),
--     private.lots_set_internal(boolean), private.lots_internal();
--   (volver a crear sale_items_before_insert de 20261103003101_sales.sql, receive_order de
--    20261105154752_orders_history.sql y delete_order de 20261208213557_edit_delete_sales_orders.sql)
--   alter table public.products drop column valor_costo_centavos;
--   drop table public.stock_lots;
--   alter table public.catalog_products drop column puntos;
