-- Ajustes de seguridad de metas y reuniones (revisión del 2026-12-10).
--
--   * `team_goal_progress`: la directora ve el avance solo de períodos que empiezan en o después
--     del mes en que la consultora empezó a compartir (misma regla que `team_tree`), y la fecha
--     pedida se acota a [2000-01-01, hoy]. El título de las metas «otra» que la consultora se puso
--     a sí misma no se devuelve (puede ser algo personal).
--   * `my_goal_progress`: agrega `puede_quitar` (la meta es mía, o quien la puso ya no está en mi
--     línea ascendente) para que la app no dependa del nombre de la directora.
--   * Reuniones en metas: solo cuenta la asistencia a reuniones que ya ocurrieron.
--   * Una exdirectora deja de ver y de editar las metas que le había puesto a alguien que ya no
--     está en su equipo.
--   * Asistencia: solo a reuniones que ya ocurrieron y a personas dentro del alcance de la reunión.

-- ---------------------------------------------------------------------------------------------
-- Avance: la asistencia solo cuenta si la reunión ya ocurrió.

create or replace function private.goal_rows(p_users uuid[], p_fecha date)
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
          and m.fecha between r.desde and r.hasta
          and m.fecha <= (now() at time zone 'America/Argentina/Buenos_Aires')::date)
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

-- ---------------------------------------------------------------------------------------------
-- Mis metas: con `puede_quitar` y el nombre de quien la puso siempre presente.

drop function public.my_goal_progress(date);

create function public.my_goal_progress(p_fecha date default null)
returns table (
  goal_id uuid,
  creada_por uuid,
  creada_por_nombre text,
  puede_quitar boolean,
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
      then coalesce(
        nullif(btrim((select p.nombre from public.profiles p where p.id = r.creada_por)), ''),
        'tu directora'
      ) end,
    r.creada_por = (select auth.uid()) or public.upline_level(r.creada_por) is null,
    r.lote, r.tipo, r.titulo, r.periodo, r.objetivo, r.desde, r.hasta, r.avance
  from private.goal_rows(
    array[(select auth.uid())],
    coalesce(p_fecha, (now() at time zone 'America/Argentina/Buenos_Aires')::date)
  ) r;
$$;

revoke execute on function public.my_goal_progress(date) from public, anon;
grant execute on function public.my_goal_progress(date) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- Metas del equipo: solo desde que comparte, fecha acotada, sin títulos personales.

create or replace function public.team_goal_progress(p_fecha date default null)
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
  with hoy as (
    select (now() at time zone 'America/Argentina/Buenos_Aires')::date as dia
  ),
  fecha as (
    select least(greatest(coalesce(p_fecha, h.dia), date '2000-01-01'), h.dia) as dia from hoy h
  ),
  visibles as (
    select d.member_id, d.nivel, p.nombre, p.compartido_desde
    from public.my_downline() d
    join public.profiles p on p.id = d.member_id
    where p.comparte_con_patrocinadora and p.compartido_desde is not null
  )
  select v.member_id, v.nombre, v.nivel, r.goal_id, r.creada_por, r.lote, r.tipo,
    case when r.tipo = 'otra' and r.creada_por = r.user_id then null else r.titulo end,
    r.periodo, r.objetivo, r.desde, r.hasta, r.avance
  from private.goal_rows(
    (select coalesce(array_agg(v.member_id), '{}') from visibles v),
    (select f.dia from fecha f)
  ) r
  join visibles v on v.member_id = r.user_id
  where r.desde >= date_trunc('month', v.compartido_desde)::date
  order by v.nivel, v.nombre, r.goal_id;
$$;

-- ---------------------------------------------------------------------------------------------
-- Metas: quien la creó la ve y la edita solo mientras la consultora siga en su equipo.

drop policy activity_goals_select on public.activity_goals;
create policy activity_goals_select on public.activity_goals
  for select to authenticated
  using (
    (select auth.uid()) = user_id
    or ((select auth.uid()) = creada_por and public.is_my_downline(user_id))
  );

drop policy activity_goals_update on public.activity_goals;
create policy activity_goals_update on public.activity_goals
  for update to authenticated
  using (
    (select auth.uid()) = creada_por
    and ((select auth.uid()) = user_id or public.is_my_downline(user_id))
  )
  with check (
    (select auth.uid()) = creada_por
    and ((select auth.uid()) = user_id or public.is_my_downline(user_id))
  );

-- ---------------------------------------------------------------------------------------------
-- Asistencia: reuniones ya ocurridas y personas dentro del alcance de la reunión.

create function public.can_mark_attendance(p_meeting uuid, p_member uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.meetings m
    join public.my_downline() d on d.member_id = p_member
    where m.id = p_meeting
      and m.user_id = (select auth.uid())
      and m.fecha <= (now() at time zone 'America/Argentina/Buenos_Aires')::date
      and (m.alcance = 'todo' or d.nivel = 1)
  );
$$;

revoke execute on function public.can_mark_attendance(uuid, uuid) from public, anon;
grant execute on function public.can_mark_attendance(uuid, uuid) to authenticated;

drop policy meeting_attendance_insert on public.meeting_attendance;
create policy meeting_attendance_insert on public.meeting_attendance
  for insert to authenticated
  with check (public.can_mark_attendance(meeting_id, member_id));

drop policy meeting_attendance_update on public.meeting_attendance;
create policy meeting_attendance_update on public.meeting_attendance
  for update to authenticated
  using (public.can_mark_attendance(meeting_id, member_id))
  with check (public.can_mark_attendance(meeting_id, member_id));

-- Reversión (no se ejecuta): volver a aplicar las definiciones de
-- 20261210034806_metas_y_reuniones.sql para goal_rows, my_goal_progress, team_goal_progress y
-- las políticas, y `drop function public.can_mark_attendance(uuid, uuid);`.
