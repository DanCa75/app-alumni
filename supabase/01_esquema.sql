-- =====================================================================
--  App del club — Esquema inicial: perfiles, roles, jugadores, asistencia
--  Pegar completo en Supabase > SQL Editor > New query > Run.
--  Se puede volver a correr sin romper nada (es idempotente).
-- =====================================================================

-- ---------- Tipos ----------
do $$ begin
  create type public.rol as enum ('jugador', 'manager', 'entrenador', 'pf', 'kine');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.linea as enum ('FW', 'BK');
exception when duplicate_object then null; end $$;

-- ---------- Perfiles (1 por usuario logueado) ----------
create table if not exists public.perfiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text not null unique,
  nombre      text,
  rol         public.rol not null default 'jugador',
  creado_en   timestamptz not null default now()
);

-- ---------- Jugadores (el plantel) ----------
create table if not exists public.jugadores (
  id              uuid primary key default gen_random_uuid(),
  nombre          text not null,
  apellido        text not null,
  puesto          text,
  linea           public.linea not null,
  division        text not null,
  email           text,                         -- opcional: vincula al jugador con su login
  perfil_id       uuid unique references public.perfiles(id) on delete set null,
  activo          boolean not null default true,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now()
);
create index if not exists jugadores_division_idx on public.jugadores (division) where activo;
create unique index if not exists jugadores_email_uq on public.jugadores (lower(email)) where email is not null;

-- ---------- Asistencia (1 fila por jugador por día) ----------
create table if not exists public.asistencia (
  id              uuid primary key default gen_random_uuid(),
  jugador_id      uuid not null references public.jugadores(id) on delete cascade,
  fecha           date not null,
  presente        boolean not null,
  registrado_por  uuid references public.perfiles(id) default auth.uid(),
  actualizado_en  timestamptz not null default now(),
  unique (jugador_id, fecha)
);
create index if not exists asistencia_fecha_idx on public.asistencia (fecha);

-- ---------- Funciones auxiliares de rol ----------
-- security definer + search_path fijo: leen perfiles sin pasar por RLS (evita recursión).
create or replace function public.mi_rol()
returns public.rol language sql stable security definer set search_path = '' as $$
  select rol from public.perfiles where id = auth.uid()
$$;

create or replace function public.es_staff()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select rol <> 'jugador' from public.perfiles where id = auth.uid()), false)
$$;

create or replace function public.es_manager()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select rol = 'manager' from public.perfiles where id = auth.uid()), false)
$$;

-- ---------- Alta automática de perfil al primer login ----------
create or replace function public.al_crear_usuario()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.perfiles (id, email) values (new.id, lower(new.email))
  on conflict (id) do nothing;
  -- Si el manager ya cargó a este jugador con ese email, se vinculan solos.
  update public.jugadores set perfil_id = new.id
   where lower(email) = lower(new.email) and perfil_id is null;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.al_crear_usuario();

-- Si se carga/edita el email de un jugador que ya tiene login, vincularlo.
create or replace function public.vincular_jugador()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.actualizado_en := now();
  if new.email is not null then
    new.email := lower(trim(new.email));
    if new.perfil_id is null then
      select id into new.perfil_id from public.perfiles where email = new.email;
    end if;
  end if;
  return new;
end $$;

drop trigger if exists jugadores_vincular on public.jugadores;
create trigger jugadores_vincular
  before insert or update on public.jugadores
  for each row execute function public.vincular_jugador();

create or replace function public.tocar_actualizado()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.actualizado_en := now();
  new.registrado_por := coalesce(auth.uid(), new.registrado_por);
  return new;
end $$;

drop trigger if exists asistencia_tocar on public.asistencia;
create trigger asistencia_tocar
  before insert or update on public.asistencia
  for each row execute function public.tocar_actualizado();

-- Nadie puede cambiarse su propio rol (solo un manager puede cambiar roles ajenos).
create or replace function public.proteger_rol()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.rol is distinct from old.rol then
    if auth.uid() is not null and (not public.es_manager() or auth.uid() = old.id) then
      raise exception 'No tenés permiso para cambiar roles';
    end if;
  end if;
  new.email := old.email;  -- el email lo maneja Supabase Auth
  return new;
end $$;

drop trigger if exists perfiles_proteger_rol on public.perfiles;
create trigger perfiles_proteger_rol
  before update on public.perfiles
  for each row execute function public.proteger_rol();

-- =====================================================================
--  Seguridad a nivel de fila (RLS)
-- =====================================================================
alter table public.perfiles   enable row level security;
alter table public.jugadores  enable row level security;
alter table public.asistencia enable row level security;

-- Perfiles: cada uno ve el suyo; el staff ve todos; cada uno edita su nombre;
-- el manager puede editar perfiles (roles) de otros.
drop policy if exists perfiles_select on public.perfiles;
create policy perfiles_select on public.perfiles for select to authenticated
  using (id = (select auth.uid()) or (select public.es_staff()));

drop policy if exists perfiles_update on public.perfiles;
create policy perfiles_update on public.perfiles for update to authenticated
  using (id = (select auth.uid()) or (select public.es_manager()))
  with check (id = (select auth.uid()) or (select public.es_manager()));

-- Jugadores: el staff ve todo el plantel; el jugador ve solo su ficha.
-- Solo el manager da de alta, edita o borra.
drop policy if exists jugadores_select on public.jugadores;
create policy jugadores_select on public.jugadores for select to authenticated
  using ((select public.es_staff()) or perfil_id = (select auth.uid()));

drop policy if exists jugadores_insert on public.jugadores;
create policy jugadores_insert on public.jugadores for insert to authenticated
  with check ((select public.es_manager()));

drop policy if exists jugadores_update on public.jugadores;
create policy jugadores_update on public.jugadores for update to authenticated
  using ((select public.es_manager())) with check ((select public.es_manager()));

drop policy if exists jugadores_delete on public.jugadores;
create policy jugadores_delete on public.jugadores for delete to authenticated
  using ((select public.es_manager()));

-- Asistencia: el staff ve todo; el jugador ve solo la suya.
-- Solo el manager la registra.
drop policy if exists asistencia_select on public.asistencia;
create policy asistencia_select on public.asistencia for select to authenticated
  using (
    (select public.es_staff())
    or jugador_id in (select id from public.jugadores where perfil_id = (select auth.uid()))
  );

drop policy if exists asistencia_insert on public.asistencia;
create policy asistencia_insert on public.asistencia for insert to authenticated
  with check ((select public.es_manager()));

drop policy if exists asistencia_update on public.asistencia;
create policy asistencia_update on public.asistencia for update to authenticated
  using ((select public.es_manager())) with check ((select public.es_manager()));

drop policy if exists asistencia_delete on public.asistencia;
create policy asistencia_delete on public.asistencia for delete to authenticated
  using ((select public.es_manager()));

-- Permisos de tabla (RLS decide qué filas). Los anónimos no ven nada.
revoke all on public.perfiles, public.jugadores, public.asistencia from anon;
grant select, update on public.perfiles to authenticated;
grant select, insert, update, delete on public.jugadores, public.asistencia to authenticated;
grant execute on function public.mi_rol(), public.es_staff(), public.es_manager() to authenticated;
