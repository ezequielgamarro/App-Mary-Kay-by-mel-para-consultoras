-- Metas de actividad (de cualquier tipo, por día, semana o mes) y reuniones de la directora.
--
-- Metas (`activity_goals`):
--   * Cada meta es de una consultora (`user_id`) y la crea ella misma o alguien de su línea
--     ascendente (su directora o la directora de su directora…). `creada_por` lo pone la base.
--   * La consultora ve sus metas; quien la creó también la ve (para seguirla).
--   * La consultora NO puede borrar una meta que le puso alguien de su línea ascendente; si sale
--     del equipo, sí. Editar una meta solo puede quien la creó.
--   * `lote` agrupa las metas que la directora asignó de una vez a varias consultoras.
--   * El avance se calcula en la base (`my_goal_progress`, `team_goal_progress`) con lo que la
--     app ya registra (ventas, productos vendidos, clientas nuevas, pedidos) más lo que se anota
--     a mano en `activity_logs` (faciales, reuniones, metas «otra»). Las reuniones a las que la
--     directora marcó asistencia cuentan también para la meta de reuniones.
--   * La directora ve el avance de quien comparte sus números con ella (mismas reglas que
--     `team_tree`: se baja de nivel solo a través de quien comparte).
--
-- Reuniones (`meetings`, `meeting_attendance`):
--   * Las crea una directora: título, descripción, fecha, hora y lugar, y elige si las ve solo su
--     primera línea o todo su equipo.
--   * La directora marca la asistencia; cada consultora ve solo su propia asistencia.
--
-- Árbol del equipo: hasta 10 niveles (antes 3), con la misma regla que `team_tree`.
-- Seguridad: las funciones que leen datos de otras usuarias son SECURITY DEFINER con
-- search_path vacío y parten siempre de auth.uid(); solo `authenticated` puede ejecutarlas.

-- ---------------------------------------------------------------------------------------------
-- Árbol del equipo

-- Mi equipo hacia abajo (sin mí), hasta 10 niveles.
create function public.my_downline()
returns table (member_id uuid, patrocinadora_id uuid, nivel integer)
language sql
stable
security definer
set search_path = ''
as $$
  with recursive arbol as (
    select p.id, p.patrocinadora_id, 1 as nivel, p.comparte_con_patrocinadora
    from public.profiles p
    where p.patrocinadora_id = (select auth.uid())
    union all
    select p.id, p.patrocinadora_id, a.nivel + 1, p.comparte_con_patrocinadora
    from public.profiles p
    join arbol a on p.patrocinadora_id = a.id
    where a.nivel < 10 and a.comparte_con_patrocinadora
  )
  select a.id, a.patrocinadora_id, a.nivel
  from arbol a
  where a.id <> (select auth.uid());
$$;

-- Verdadero si `p_member` está en mi equipo (cualquier nivel visible).
create function public.is_my_downline(p_member uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.my_downline() d where d.member_id = p_member);
$$;

-- A cuántos niveles por encima mío está `p_user` (1 = mi directora directa); null si no está en
-- mi línea ascendente. Se sube a través de quien comparte, igual que `my_downline` baja.
create function public.upline_level(p_user uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  with recursive arriba as (
    select pr.patrocinadora_id as id, 1 as nivel
    from public.profiles pr
    where pr.id = (select auth.uid()) and pr.patrocinadora_id is not null
    union all
    select pr.patrocinadora_id, a.nivel + 1
    from arriba a
    join public.profiles pr on pr.id = a.id
    where a.nivel < 10
      and a.id <> p_user
      and pr.comparte_con_patrocinadora
      and pr.patrocinadora_id is not null
  )
  select min(a.nivel) from arriba a where a.id = p_user and p_user <> (select auth.uid());
$$;

-- Nombres de mi equipo (para asignar metas y marcar asistencia). Nunca números.
create function public.team_members_basic()
returns table (member_id uuid, patrocinadora_id uuid, nivel integer, nombre text)
language sql
stable
security definer
set search_path = ''
as $$
  select d.member_id, d.patrocinadora_id, d.nivel, p.nombre
  from public.my_downline() d
  join public.profiles p on p.id = d.member_id
  order by d.nivel, p.nombre, d.member_id;
$$;

-- ---------------------------------------------------------------------------------------------
-- Metas de actividad

create table public.activity_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  creada_por uuid not null default auth.uid() references auth.users (id) on delete cascade,
  lote uuid not null default gen_random_uuid(),
  tipo text not null check (
    tipo in ('productos', 'ventas', 'monto', 'clientas', 'pedidos', 'faciales', 'reuniones', 'otra')
  ),
  -- Obligatorio en las metas «otra» («Llamar a 5 clientas»); opcional en las demás.
  titulo text check (titulo is null or char_length(btrim(titulo)) between 1 and 60),
  periodo text not null check (periodo in ('dia', 'semana', 'mes')),
  -- Cantidad a alcanzar; en las metas de `monto`, centavos.
  objetivo bigint not null check (objetivo between 1 and 1000000000000000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (tipo <> 'otra' or titulo is not null)
);

create index activity_goals_user_id_idx on public.activity_goals (user_id);
create index activity_goals_creada_por_idx on public.activity_goals (creada_por);

-- Lo que se anota a mano: faciales, reuniones y avances de metas «otra».
create table public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  tipo text not null check (tipo in ('faciales', 'reuniones', 'otra')),
  goal_id uuid references public.activity_goals (id) on delete cascade,
  fecha date not null,
  cantidad integer not null default 1 check (cantidad between 1 and 1000),
  created_at timestamptz not null default now(),
  check ((tipo = 'otra') = (goal_id is not null))
);

create index activity_logs_user_id_fecha_idx on public.activity_logs (user_id, fecha);
create index activity_logs_goal_id_idx on public.activity_logs (goal_id) where goal_id is not null;

revoke all on public.activity_goals, public.activity_logs from anon, authenticated;
grant select, delete on public.activity_goals, public.activity_logs to authenticated;
grant insert (user_id, lote, tipo, titulo, periodo, objetivo) on public.activity_goals
  to authenticated;
grant update (titulo, periodo, objetivo) on public.activity_goals to authenticated;
grant insert (tipo, goal_id, fecha, cantidad) on public.activity_logs to authenticated;

alter table public.activity_goals enable row level security;
alter table public.activity_logs enable row level security;

create policy activity_goals_select on public.activity_goals
  for select to authenticated
  using ((select auth.uid()) = user_id or (select auth.uid()) = creada_por);
-- Para mí, o para alguien de mi equipo.
create policy activity_goals_insert on public.activity_goals
  for insert to authenticated
  with check (
    (select auth.uid()) = creada_por
    and ((select auth.uid()) = user_id or public.is_my_downline(user_id))
  );
create policy activity_goals_update on public.activity_goals
  for update to authenticated
  using ((select auth.uid()) = creada_por)
  with check ((select auth.uid()) = creada_por);
-- Quien la creó, o la consultora si quien la creó ya no está en su línea ascendente.
create policy activity_goals_delete on public.activity_goals
  for delete to authenticated
  using (
    (select auth.uid()) = creada_por
    or ((select auth.uid()) = user_id and public.upline_level(creada_por) is null)
  );

create policy activity_logs_select on public.activity_logs
  for select to authenticated using ((select auth.uid()) = user_id);
create policy activity_logs_insert on public.activity_logs
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and (
      goal_id is null
      or exists (
        select 1 from public.activity_goals g
        where g.id = goal_id and g.user_id = (select auth.uid())
      )
    )
  );
create policy activity_logs_delete on public.activity_logs
  for delete to authenticated using ((select auth.uid()) = user_id);

create trigger activity_goals_set_updated_at
  before update on public.activity_goals
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------------------------
-- Reuniones

create table public.meetings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  titulo text not null check (char_length(btrim(titulo)) between 1 and 80),
  descripcion text check (descripcion is null or char_length(descripcion) <= 1000),
  fecha date not null,
  hora time,
  lugar text check (lugar is null or char_length(btrim(lugar)) between 1 and 200),
  alcance text not null default 'todo' check (alcance in ('primera_linea', 'todo')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index meetings_user_id_fecha_idx on public.meetings (user_id, fecha);

create table public.meeting_attendance (
  meeting_id uuid not null references public.meetings (id) on delete cascade,
  member_id uuid not null references auth.users (id) on delete cascade,
  asistio boolean not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (meeting_id, member_id)
);

create index meeting_attendance_member_id_idx on public.meeting_attendance (member_id);

revoke all on public.meetings, public.meeting_attendance from anon, authenticated;
grant select, delete on public.meetings, public.meeting_attendance to authenticated;
grant insert (titulo, descripcion, fecha, hora, lugar, alcance) on public.meetings
  to authenticated;
grant update (titulo, descripcion, fecha, hora, lugar, alcance) on public.meetings
  to authenticated;
grant insert (meeting_id, member_id, asistio) on public.meeting_attendance to authenticated;
grant update (asistio) on public.meeting_attendance to authenticated;

alter table public.meetings enable row level security;
alter table public.meeting_attendance enable row level security;

-- Las mías, y las de mi línea ascendente que me incluyen.
create policy meetings_select on public.meetings
  for select to authenticated
  using (
    (select auth.uid()) = user_id
    or (alcance = 'primera_linea' and public.upline_level(user_id) = 1)
    or (alcance = 'todo' and public.upline_level(user_id) is not null)
  );
create policy meetings_insert on public.meetings
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy meetings_update on public.meetings
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy meetings_delete on public.meetings
  for delete to authenticated using ((select auth.uid()) = user_id);

create policy meeting_attendance_select on public.meeting_attendance
  for select to authenticated
  using (
    (select auth.uid()) = member_id
    or exists (
      select 1 from public.meetings m
      where m.id = meeting_id and m.user_id = (select auth.uid())
    )
  );
create policy meeting_attendance_insert on public.meeting_attendance
  for insert to authenticated
  with check (
    exists (
      select 1 from public.meetings m
      where m.id = meeting_id and m.user_id = (select auth.uid())
    )
    and public.is_my_downline(member_id)
  );
create policy meeting_attendance_update on public.meeting_attendance
  for update to authenticated
  using (
    exists (
      select 1 from public.meetings m
      where m.id = meeting_id and m.user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.meetings m
      where m.id = meeting_id and m.user_id = (select auth.uid())
    )
  );
create policy meeting_attendance_delete on public.meeting_attendance
  for delete to authenticated
  using (
    exists (
      select 1 from public.meetings m
      where m.id = meeting_id and m.user_id = (select auth.uid())
    )
  );

create trigger meetings_set_updated_at
  before update on public.meetings
  for each row execute function private.set_updated_at();
create trigger meeting_attendance_set_updated_at
  before update on public.meeting_attendance
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------------------------
-- Avance de las metas

-- Interna (esquema private, sin acceso desde la API): metas de `p_users` con su avance en el
-- período que contiene `p_fecha`. La semana va de lunes a domingo.
create function private.goal_rows(p_users uuid[], p_fecha date)
returns table (
  goal_id uuid,
  user_id uuid,
  creada_por uuid,
  lote uuid,
  tipo text,
  titulo text,
  periodo text,
  objetivo bigint,
  desde date,
  hasta date,
  avance bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  select g.id, g.user_id, g.creada_por, g.lote, g.tipo, g.titulo, g.periodo, g.objetivo,
    r.desde, r.hasta,
    (case g.tipo
      when 'productos' then (
        select coalesce(sum(si.cantidad), 0) from public.sale_items si
        join public.sales s on s.id = si.sale_id
        where s.user_id = g.user_id and s.estado = 'activa'
          and s.vendida_el between r.desde and r.hasta)
      when 'ventas' then (
        select count(*) from public.sales s
        where s.user_id = g.user_id and s.estado = 'activa'
          and s.vendida_el between r.desde and r.hasta)
      when 'monto' then (
        select coalesce(sum(s.total_centavos), 0) from public.sales s
        where s.user_id = g.user_id and s.estado = 'activa'
          and s.vendida_el between r.desde and r.hasta)
      when 'clientas' then (
        select count(*) from public.clients c
        where c.user_id = g.user_id
          and (c.created_at at time zone 'America/Argentina/Buenos_Aires')::date
            between r.desde and r.hasta)
      when 'pedidos' then (
        select count(*) from public.orders o
        where o.user_id = g.user_id and o.estado <> 'cancelado'
          and o.pedido_el between r.desde and r.hasta)
      when 'faciales' then (
        select coalesce(sum(l.cantidad), 0) from public.activity_logs l
        where l.user_id = g.user_id and l.tipo = 'faciales'
          and l.fecha between r.desde and r.hasta)
      when 'reuniones' then (
        select coalesce(sum(l.cantidad), 0) from public.activity_logs l
        where l.user_id = g.user_id and l.tipo = 'reuniones'
          and l.fecha between r.desde and r.hasta)
        + (
        select count(*) from public.meeting_attendance a
        join public.meetings m on m.id = a.meeting_id
        where a.member_id = g.user_id and a.asistio
          and m.fecha between r.desde and r.hasta)
      else (
        select coalesce(sum(l.cantidad), 0) from public.activity_logs l
        where l.goal_id = g.id and l.fecha between r.desde and r.hasta)
    end)::bigint
  from public.activity_goals g
  cross join lateral (
    select case g.periodo
      when 'dia' then p_fecha
      when 'semana' then date_trunc('week', p_fecha)::date
      else date_trunc('month', p_fecha)::date
    end as desde
  ) d
  cross join lateral (
    select d.desde,
      case g.periodo
        when 'dia' then d.desde
        when 'semana' then d.desde + 6
        else (d.desde + interval '1 month' - interval '1 day')::date
      end as hasta
  ) r
  where g.user_id = any (p_users)
  order by g.created_at, g.id;
$$;

revoke execute on function private.goal_rows(uuid[], date) from public, anon, authenticated;

-- Mis metas con su avance en el período que contiene `p_fecha` (hoy si no se pasa).
create function public.my_goal_progress(p_fecha date default null)
returns table (
  goal_id uuid,
  creada_por uuid,
  creada_por_nombre text,
  lote uuid,
  tipo text,
  titulo text,
  periodo text,
  objetivo bigint,
  desde date,
  hasta date,
  avance bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  select r.goal_id, r.creada_por,
    case when r.creada_por <> (select auth.uid())
      then (select p.nombre from public.profiles p where p.id = r.creada_por) end,
    r.lote, r.tipo, r.titulo, r.periodo, r.objetivo, r.desde, r.hasta, r.avance
  from private.goal_rows(
    array[(select auth.uid())],
    coalesce(p_fecha, (now() at time zone 'America/Argentina/Buenos_Aires')::date)
  ) r;
$$;

-- Metas de mi equipo con su avance: solo de quien comparte sus números conmigo.
create function public.team_goal_progress(p_fecha date default null)
returns table (
  member_id uuid,
  nombre text,
  nivel integer,
  goal_id uuid,
  creada_por uuid,
  lote uuid,
  tipo text,
  titulo text,
  periodo text,
  objetivo bigint,
  desde date,
  hasta date,
  avance bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  with visibles as (
    select d.member_id, d.nivel, p.nombre
    from public.my_downline() d
    join public.profiles p on p.id = d.member_id
    where p.comparte_con_patrocinadora and p.compartido_desde is not null
  )
  select v.member_id, v.nombre, v.nivel, r.goal_id, r.creada_por, r.lote, r.tipo, r.titulo,
    r.periodo, r.objetivo, r.desde, r.hasta, r.avance
  from private.goal_rows(
    (select coalesce(array_agg(v.member_id), '{}') from visibles v),
    coalesce(p_fecha, (now() at time zone 'America/Argentina/Buenos_Aires')::date)
  ) r
  join visibles v on v.member_id = r.user_id
  order by v.nivel, v.nombre, r.goal_id;
$$;

revoke execute on function public.my_downline() from public, anon;
revoke execute on function public.is_my_downline(uuid) from public, anon;
revoke execute on function public.upline_level(uuid) from public, anon;
revoke execute on function public.team_members_basic() from public, anon;
revoke execute on function public.my_goal_progress(date) from public, anon;
revoke execute on function public.team_goal_progress(date) from public, anon;
grant execute on function public.my_downline() to authenticated;
grant execute on function public.is_my_downline(uuid) to authenticated;
grant execute on function public.upline_level(uuid) to authenticated;
grant execute on function public.team_members_basic() to authenticated;
grant execute on function public.my_goal_progress(date) to authenticated;
grant execute on function public.team_goal_progress(date) to authenticated;

-- Reversión (no se ejecuta; guardada por si hay que deshacer):
--   drop function public.team_goal_progress(date);
--   drop function public.my_goal_progress(date);
--   drop function private.goal_rows(uuid[], date);
--   drop table public.meeting_attendance, public.meetings;
--   drop table public.activity_logs, public.activity_goals;
--   drop function public.team_members_basic();
--   drop function public.upline_level(uuid);
--   drop function public.is_my_downline(uuid);
--   drop function public.my_downline();
