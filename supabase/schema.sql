-- Esquema para guardar los datos del ERP en Supabase.
-- Ejecutar una sola vez en: Supabase > SQL Editor.

-- Estado actual (un documento por usuario)
create table if not exists public.erp_state (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

-- Copias de seguridad automáticas (una por día)
create table if not exists public.erp_backups (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  data jsonb not null,
  created_at timestamptz not null default now()
);
create index if not exists erp_backups_user_created on public.erp_backups (user_id, created_at desc);

-- Seguridad: cada usuario solo ve y modifica sus propios datos
alter table public.erp_state enable row level security;
alter table public.erp_backups enable row level security;

create policy "estado propio - leer" on public.erp_state for select using ((select auth.uid()) = user_id);
create policy "estado propio - crear" on public.erp_state for insert with check ((select auth.uid()) = user_id);
create policy "estado propio - modificar" on public.erp_state for update using ((select auth.uid()) = user_id);

create policy "copias propias - leer" on public.erp_backups for select using ((select auth.uid()) = user_id);
create policy "copias propias - crear" on public.erp_backups for insert with check ((select auth.uid()) = user_id);
