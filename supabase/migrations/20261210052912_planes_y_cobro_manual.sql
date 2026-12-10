-- Planes (gratis / prueba / Pro / Pro Líder) y cobro por transferencia manual.
--
--   * Cada cuenta nueva arranca con 14 días de prueba de Pro (`plan_periods`, origen «prueba»).
--   * Plan gratis: hasta 7 clientas. El tope lo aplica la base (trigger en `clients`), no solo la
--     app. Nunca se borran datos: quien ya tenía más clientas las conserva, solo no suma nuevas.
--   * Pro se paga por transferencia: la consultora transfiere con su código de referencia y avisa
--     «Ya transferí» (`payment_requests`, con foto del comprobante opcional en el bucket privado
--     `comprobantes`). Un administrador (tabla privada `app_admins`) la aprueba por 30 o 365 días
--     y eso crea el período en `plan_periods`.
--   * Pro Líder gratis para quien tiene 20 consultoras activas en todo su equipo (hasta 10
--     niveles). Activa = cargó un pedido no cancelado este mes o el anterior (un mes de
--     tolerancia). Solo se cuenta: no se expone ningún dato de nadie.
--   * La fecha de «hoy» la pone el servidor (hora de Argentina): cambiar la hora del teléfono no
--     estira el plan.
--   * Precios y datos para transferir viven en `app_settings` (una sola fila) y se cambian desde
--     el panel de Supabase; la app los lee.

-- ---------------------------------------------------------------------------------------------
-- Configuración y administradores

create table public.app_settings (
  id boolean primary key default true check (id),
  precio_pro_mes bigint not null default 699000 check (precio_pro_mes > 0),
  precio_pro_anio bigint not null default 6990000 check (precio_pro_anio > 0),
  precio_lider_mes bigint not null default 1499000 check (precio_lider_mes > 0),
  precio_lider_anio bigint not null default 14990000 check (precio_lider_anio > 0),
  transferencia_alias text not null default '',
  transferencia_cbu text not null default '',
  transferencia_titular text not null default '',
  updated_at timestamptz not null default now()
);
comment on table public.app_settings is
  'Precios (centavos) y datos para transferir. Una sola fila; se edita desde el panel de Supabase.';
insert into public.app_settings default values;

alter table public.app_settings enable row level security;
revoke all on public.app_settings from anon, authenticated;
grant select on public.app_settings to authenticated;
create policy app_settings_select on public.app_settings
  for select to authenticated using (true);
create trigger app_settings_set_updated_at before update on public.app_settings
  for each row execute function private.set_updated_at();

create table private.app_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
comment on table private.app_admins is 'Quién aprueba pagos. Se carga a mano desde el panel.';

-- Verdadero si quien llama es administrador. Solo dice eso de sí misma.
create function public.is_app_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from private.app_admins a where a.user_id = (select auth.uid()));
$$;

create function private.today_ar()
returns date
language sql
stable
set search_path = ''
as $$
  select (now() at time zone 'America/Argentina/Buenos_Aires')::date;
$$;

-- ---------------------------------------------------------------------------------------------
-- Pedidos de pago y períodos de plan

create table public.payment_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  plan text not null check (plan in ('pro', 'pro_lider')),
  periodo text not null check (periodo in ('mes', 'anio')),
  monto_centavos bigint not null check (monto_centavos > 0),
  comprobante_path text check (comprobante_path is null or comprobante_path like user_id::text || '/%'),
  nota text check (nota is null or char_length(nota) <= 300),
  estado text not null default 'pendiente' check (estado in ('pendiente', 'aprobado', 'rechazado')),
  motivo_rechazo text check (motivo_rechazo is null or char_length(motivo_rechazo) <= 300),
  dias_otorgados integer check (dias_otorgados is null or dias_otorgados in (30, 365)),
  resuelto_el timestamptz,
  resuelto_por uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
-- Un solo aviso pendiente por persona.
create unique index payment_requests_una_pendiente on public.payment_requests (user_id)
  where estado = 'pendiente';
create index payment_requests_user_idx on public.payment_requests (user_id, created_at desc);
create index payment_requests_resuelto_por_idx on public.payment_requests (resuelto_por);

create table public.plan_periods (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  plan text not null check (plan in ('prueba', 'pro', 'pro_lider')),
  desde date not null,
  hasta date not null,
  origen text not null check (origen in ('prueba', 'transferencia', 'mercadopago', 'regalo')),
  payment_request_id uuid references public.payment_requests (id) on delete set null,
  created_at timestamptz not null default now(),
  check (hasta >= desde)
);
create index plan_periods_user_idx on public.plan_periods (user_id, hasta desc);
create index plan_periods_request_idx on public.plan_periods (payment_request_id);

alter table public.payment_requests enable row level security;
alter table public.plan_periods enable row level security;
-- Solo lectura de lo propio: se escribe únicamente con las funciones de abajo.
revoke all on public.payment_requests, public.plan_periods from anon, authenticated;
grant select on public.payment_requests, public.plan_periods to authenticated;
create policy payment_requests_select_propios on public.payment_requests
  for select to authenticated using ((select auth.uid()) = user_id);
create policy plan_periods_select_propios on public.plan_periods
  for select to authenticated using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------------------------
-- Cálculo del plan

-- Consultoras activas en todo el equipo de `p_user` (hasta 10 niveles, compartan o no sus
-- números: solo se cuenta).
create function private.active_team_count(p_user uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  with recursive arbol as (
    select p.id, 1 as nivel from public.profiles p where p.patrocinadora_id = p_user
    union all
    select p.id, a.nivel + 1
    from public.profiles p
    join arbol a on p.patrocinadora_id = a.id
    where a.nivel < 10
  )
  select count(distinct a.id)::integer
  from arbol a
  where a.id <> p_user
    and exists (
      select 1 from public.orders o
      where o.user_id = a.id
        and o.estado <> 'cancelado'
        and o.pedido_el >= (date_trunc('month', private.today_ar()) - interval '1 month')::date
    );
$$;

-- Período pago o de prueba vigente con mayor plan (pro_lider > pro > prueba).
create function private.current_period(p_user uuid)
returns table (plan text, hasta date)
language sql
stable
security definer
set search_path = ''
as $$
  select pp.plan, max(pp.hasta)
  from public.plan_periods pp
  where pp.user_id = p_user and private.today_ar() between pp.desde and pp.hasta
  group by pp.plan
  order by case pp.plan when 'pro_lider' then 0 when 'pro' then 1 else 2 end
  limit 1;
$$;

create function private.has_pro(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from private.current_period(p_user))
    or private.active_team_count(p_user) >= 20;
$$;

-- Mi plan, todo lo que la app necesita para la pantalla «Tu plan».
create function public.my_plan()
returns table (
  plan text,
  hasta date,
  lider_por_equipo boolean,
  activas integer,
  referencia text,
  clientas integer,
  limite_clientas integer,
  es_admin boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_plan text;
  v_hasta date;
  v_activas integer;
begin
  if v_uid is null then
    raise exception 'Sin sesión' using errcode = '42501';
  end if;
  select cp.plan, cp.hasta into v_plan, v_hasta from private.current_period(v_uid) cp;
  v_activas := private.active_team_count(v_uid);
  if v_activas >= 20 then
    -- El Pro Líder por equipo no vence mientras siga habiendo 20 activas.
    v_plan := 'pro_lider';
    v_hasta := null;
  end if;
  return query select
    coalesce(v_plan, 'gratis'),
    v_hasta,
    v_activas >= 20,
    v_activas,
    'BELLA-' || upper(substr(replace(v_uid::text, '-', ''), 1, 6)),
    (select count(*)::integer from public.clients c where c.user_id = v_uid),
    case when coalesce(v_plan, 'gratis') = 'gratis' then 7 end,
    public.is_app_admin();
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Tope de clientas del plan gratis

create function private.clients_check_plan_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Serializa las altas de la misma usuaria para que dos a la vez no pasen el tope.
  perform pg_advisory_xact_lock(hashtext('clients_limit:' || new.user_id::text));
  if (select count(*) from public.clients c where c.user_id = new.user_id) >= 7
     and not private.has_pro(new.user_id) then
    raise exception 'El plan gratis permite hasta 7 clientas.'
      using errcode = 'P0001', hint = 'LIMITE_CLIENTAS';
  end if;
  return new;
end;
$$;

create trigger clients_check_plan_limit before insert on public.clients
  for each row execute function private.clients_check_plan_limit();

-- ---------------------------------------------------------------------------------------------
-- Prueba de 14 días: cuentas nuevas y las que ya existen

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, nombre)
  values (new.id, left(coalesce(new.raw_user_meta_data ->> 'nombre', ''), 120));
  insert into public.plan_periods (user_id, plan, desde, hasta, origen)
  values (new.id, 'prueba', private.today_ar(), private.today_ar() + 13, 'prueba');
  return new;
end;
$$;

insert into public.plan_periods (user_id, plan, desde, hasta, origen)
select p.id, 'prueba', private.today_ar(), private.today_ar() + 13, 'prueba'
from public.profiles p;

-- ---------------------------------------------------------------------------------------------
-- «Ya transferí»

create function public.submit_payment_request(
  p_plan text,
  p_periodo text,
  p_comprobante_path text,
  p_nota text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_monto bigint;
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'Sin sesión' using errcode = '42501';
  end if;
  if p_plan not in ('pro', 'pro_lider') or p_periodo not in ('mes', 'anio') then
    raise exception 'Plan o período inválido' using errcode = '22023';
  end if;
  if p_comprobante_path is not null and p_comprobante_path not like v_uid::text || '/%' then
    raise exception 'Comprobante inválido' using errcode = '42501';
  end if;
  if exists (select 1 from public.payment_requests r where r.user_id = v_uid and r.estado = 'pendiente') then
    raise exception 'Ya tenés un aviso de pago esperando revisión.'
      using errcode = 'P0001', hint = 'PAGO_PENDIENTE';
  end if;
  -- El monto sale de la configuración, no de la app.
  select case
           when p_plan = 'pro' and p_periodo = 'mes' then s.precio_pro_mes
           when p_plan = 'pro' then s.precio_pro_anio
           when p_periodo = 'mes' then s.precio_lider_mes
           else s.precio_lider_anio
         end
    into v_monto
  from public.app_settings s;
  insert into public.payment_requests (user_id, plan, periodo, monto_centavos, comprobante_path, nota)
  values (v_uid, p_plan, p_periodo, v_monto, p_comprobante_path, nullif(left(trim(p_nota), 300), ''))
  returning id into v_id;
  return v_id;
end;
$$;

-- La consultora puede retirar su aviso mientras está pendiente (por ejemplo, si se equivocó).
create function public.cancel_payment_request(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.payment_requests r
  where r.id = p_id and r.user_id = (select auth.uid()) and r.estado = 'pendiente';
  if not found then
    raise exception 'No se encontró el aviso pendiente' using errcode = 'P0002';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Panel del administrador

create function public.admin_payment_requests(p_estado text)
returns table (
  id uuid,
  user_id uuid,
  nombre text,
  referencia text,
  plan text,
  periodo text,
  monto_centavos bigint,
  comprobante_path text,
  nota text,
  estado text,
  motivo_rechazo text,
  dias_otorgados integer,
  created_at timestamptz,
  resuelto_el timestamptz,
  plan_hasta date
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_app_admin() then
    raise exception 'Solo para administración' using errcode = '42501';
  end if;
  return query
  select r.id, r.user_id, pr.nombre,
         'BELLA-' || upper(substr(replace(r.user_id::text, '-', ''), 1, 6)),
         r.plan, r.periodo, r.monto_centavos, r.comprobante_path, r.nota, r.estado,
         r.motivo_rechazo, r.dias_otorgados, r.created_at, r.resuelto_el,
         (select max(pp.hasta) from public.plan_periods pp
           where pp.user_id = r.user_id and pp.plan in ('pro', 'pro_lider'))
  from public.payment_requests r
  join public.profiles pr on pr.id = r.user_id
  where p_estado is null or r.estado = p_estado
  order by r.created_at desc
  limit 200;
end;
$$;

create function public.admin_resolve_payment(
  p_id uuid,
  p_aprobar boolean,
  p_dias integer,
  p_motivo text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_req public.payment_requests;
  v_desde date;
begin
  if not public.is_app_admin() then
    raise exception 'Solo para administración' using errcode = '42501';
  end if;
  select * into v_req from public.payment_requests r where r.id = p_id for update;
  if not found or v_req.estado <> 'pendiente' then
    raise exception 'El aviso ya no está pendiente' using errcode = 'P0001', hint = 'YA_RESUELTO';
  end if;

  if p_aprobar then
    if p_dias not in (30, 365) then
      raise exception 'Días inválidos' using errcode = '22023';
    end if;
    -- Si todavía le queda Pro pago, el período nuevo arranca cuando termina el actual.
    select greatest(private.today_ar(), coalesce(max(pp.hasta) + 1, private.today_ar()))
      into v_desde
    from public.plan_periods pp
    where pp.user_id = v_req.user_id and pp.plan in ('pro', 'pro_lider');
    insert into public.plan_periods (user_id, plan, desde, hasta, origen, payment_request_id)
    values (v_req.user_id, v_req.plan, v_desde, v_desde + p_dias - 1, 'transferencia', v_req.id);
    update public.payment_requests
       set estado = 'aprobado', dias_otorgados = p_dias, resuelto_el = now(),
           resuelto_por = (select auth.uid())
     where id = p_id;
  else
    update public.payment_requests
       set estado = 'rechazado', motivo_rechazo = nullif(left(trim(p_motivo), 300), ''),
           resuelto_el = now(), resuelto_por = (select auth.uid())
     where id = p_id;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Comprobantes (bucket privado)

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('comprobantes', 'comprobantes', false, 2097152, array['image/jpeg']);

-- Cada una sube solo en su carpeta (<uid>/...). Los comprobantes no se pisan ni se borran.
create policy comprobantes_insert_propios on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'comprobantes'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
create policy comprobantes_select_propios_o_admin on storage.objects
  for select to authenticated
  using (
    bucket_id = 'comprobantes'
    and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.is_app_admin()))
  );

-- ---------------------------------------------------------------------------------------------
-- Permisos de ejecución

revoke execute on function private.today_ar() from public, anon, authenticated;
revoke execute on function private.active_team_count(uuid) from public, anon, authenticated;
revoke execute on function private.current_period(uuid) from public, anon, authenticated;
revoke execute on function private.has_pro(uuid) from public, anon, authenticated;
revoke execute on function private.clients_check_plan_limit() from public, anon, authenticated;
revoke execute on function public.is_app_admin() from public, anon;
revoke execute on function public.my_plan() from public, anon;
revoke execute on function public.submit_payment_request(text, text, text, text) from public, anon;
revoke execute on function public.cancel_payment_request(uuid) from public, anon;
revoke execute on function public.admin_payment_requests(text) from public, anon;
revoke execute on function public.admin_resolve_payment(uuid, boolean, integer, text) from public, anon;
grant execute on function public.is_app_admin() to authenticated;
grant execute on function public.my_plan() to authenticated;
grant execute on function public.submit_payment_request(text, text, text, text) to authenticated;
grant execute on function public.cancel_payment_request(uuid) to authenticated;
grant execute on function public.admin_payment_requests(text) to authenticated;
grant execute on function public.admin_resolve_payment(uuid, boolean, integer, text) to authenticated;
