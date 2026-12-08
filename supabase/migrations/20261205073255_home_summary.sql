-- Totales del inicio calculados en la base.
-- Antes la app traía todas las ventas, productos y gastos y sumaba en el teléfono; la Data API
-- devuelve como máximo 1000 filas por consulta, así que con más datos los totales salían cortos.
-- SECURITY INVOKER: corre con la RLS de quien llama. Además filtra por auth.uid() de forma
-- explícita, para que el resumen sea siempre el propio aunque una política futura abra lecturas.
--   p_today: «hoy» en Argentina (AAAA-MM-DD), lo manda la app para que el mes sea el de la usuaria.
-- ---------------------------------------------------------------------------
create function public.home_summary(p_today date)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with params as (
    select date_trunc('month', p_today)::date as desde,
           (date_trunc('month', p_today) + interval '1 month')::date as hasta,
           auth.uid() as uid
  ),
  activas as (
    select s.* from public.sales s, params
    where s.user_id = params.uid and s.estado = 'activa'
  ),
  mes as (
    select coalesce(sum(a.total_centavos), 0) as vendido, count(*) as ventas
    from activas a, params
    where a.vendida_el >= params.desde and a.vendida_el < params.hasta
  ),
  ganancia as (
    select coalesce(sum(i.cantidad * (i.precio_centavos - i.costo_centavos)), 0) as total
    from public.sale_items i
    join activas a on a.id = i.sale_id, params
    where a.vendida_el >= params.desde and a.vendida_el < params.hasta
  ),
  gastos as (
    select coalesce(sum(e.monto_centavos), 0) as total
    from public.expenses e, params
    where e.user_id = params.uid and e.fecha >= params.desde and e.fecha < params.hasta
  ),
  stock as (
    select coalesce(sum(p.costo_centavos * p.stock), 0) as valor,
           count(*) filter (where p.stock = 0) as sin_stock,
           count(*) filter (where p.stock > 0 and p.stock_minimo > 0 and p.stock <= p.stock_minimo) as bajo
    from public.products p, params
    where p.user_id = params.uid
  ),
  deudas as (
    select a.client_id, c.nombre, sum(a.saldo_centavos) as saldo, min(a.vence_el) as vence_el
    from activas a
    join public.clients c on c.id = a.client_id
    where a.saldo_centavos > 0
    group by a.client_id, c.nombre
  ),
  top_deudas as (
    select d.* from deudas d
    order by (d.vence_el is not null and d.vence_el < p_today) desc, d.saldo desc, d.nombre
    limit 5
  )
  select jsonb_build_object(
    'vendido_mes', mes.vendido,
    'ventas_mes', mes.ventas,
    'ganancia_mes', ganancia.total,
    'gastos_mes', gastos.total,
    'por_cobrar', (select coalesce(sum(saldo_centavos), 0) from activas),
    'valor_stock', stock.valor,
    'productos_sin_stock', stock.sin_stock,
    'productos_stock_bajo', stock.bajo,
    'deudoras', coalesce(
      (select jsonb_agg(jsonb_build_object(
          'client_id', t.client_id, 'nombre', t.nombre, 'saldo', t.saldo, 'vence_el', t.vence_el)
          order by (t.vence_el is not null and t.vence_el < p_today) desc, t.saldo desc, t.nombre)
       from top_deudas t),
      '[]'::jsonb)
  )
  from mes, ganancia, gastos, stock;
$$;

revoke execute on function public.home_summary(date) from public, anon;
grant execute on function public.home_summary(date) to authenticated;

-- Reversión (no se ejecuta; guardada por si hay que deshacer):
--   drop function if exists public.home_summary(date);
