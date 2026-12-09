-- Catálogo Mary Kay Argentina: la consultora elige de acá los productos que tiene y cuántos.
--
--   * `catalog_products` es la lista oficial (nombre, tono, categoría, precio al público y foto),
--     compartida por todas las consultoras. Solo se lee desde la app; se actualiza con migraciones.
--     La carga inicial está en la migración siguiente (`..._catalog_products_seed.sql`).
--   * `products.catalogo_sku` vincula un producto de la consultora con su ficha del catálogo
--     (null = producto cargado a mano). Una consultora no puede tener dos veces el mismo SKU.
--   * El aviso de stock bajo pasa a ser 1 por defecto, también en los productos que tenían 0
--     (0 = sin aviso), para que todas reciban el aviso cuando les queda la última unidad.
--
-- Las fotos son las que publica Mary Kay en su sitio de pedidos (URL pública, sin sesión).

create table public.catalog_products (
  sku text primary key check (sku ~ '^[0-9]{4,20}$'),
  nombre text not null check (char_length(btrim(nombre)) between 1 and 160),
  tono text check (tono is null or char_length(btrim(tono)) between 1 and 80),
  categoria text not null
    check (categoria in ('Cuidado de la Piel', 'Maquillaje', 'Cuidado del Cuerpo', 'Fragancias')),
  precio_centavos bigint not null check (precio_centavos between 0 and 100000000000),
  imagen_url text check (
    imagen_url is null
    or (char_length(imagen_url) <= 500 and starts_with(imagen_url, 'https://order.marykayintouch.com.ar/'))
  ),
  es_set boolean not null default false,
  nuevo boolean not null default false,
  activo boolean not null default true,
  updated_at timestamptz not null default now()
);

create index catalog_products_categoria_nombre_idx on public.catalog_products (categoria, nombre);

revoke all on public.catalog_products from anon, authenticated;
grant select on public.catalog_products to authenticated;

alter table public.catalog_products enable row level security;

-- Cualquier consultora con sesión lo lee; nadie lo escribe desde la app.
create policy catalog_products_select_todas on public.catalog_products
  for select to authenticated
  using (true);

alter table public.products
  add column catalogo_sku text references public.catalog_products (sku) on delete set null;

create unique index products_user_id_catalogo_sku_key on public.products (user_id, catalogo_sku)
  where catalogo_sku is not null;

-- Para el `on delete set null` y para buscar productos por ficha.
create index products_catalogo_sku_idx on public.products (catalogo_sku)
  where catalogo_sku is not null;

grant insert (catalogo_sku) on public.products to authenticated;

alter table public.products alter column stock_minimo set default 1;
update public.products set stock_minimo = 1 where stock_minimo = 0;

-- Reversión (no se ejecuta; guardada por si hay que deshacer):
--   alter table public.products alter column stock_minimo set default 0;
--   drop index if exists public.products_catalogo_sku_idx;
--   drop index if exists public.products_user_id_catalogo_sku_key;
--   alter table public.products drop column catalogo_sku;
--   drop table if exists public.catalog_products;
--   (los productos que pasaron de mínimo 0 a 1 no se distinguen después: quedan en 1)
