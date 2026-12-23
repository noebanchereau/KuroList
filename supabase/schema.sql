-- KuroList V1 — Schéma Supabase pour la synchronisation cloud par utilisateur
-- Sécurité : RLS activée, accès limité strictement au rôle authenticated et au propriétaire

create table if not exists public.user_anime_data (
  user_id uuid primary key references auth.users(id) on delete cascade,
  anime_list jsonb not null default '[]'::jsonb,
  settings jsonb not null default '{}'::jsonb,
  dismissed_alerts jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.user_anime_data enable row level security;

revoke all on public.user_anime_data from anon;
grant select, insert, update, delete on public.user_anime_data to authenticated;

drop policy if exists "Lecture de ses propres données" on public.user_anime_data;
create policy "Lecture de ses propres données"
  on public.user_anime_data
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Création de ses propres données" on public.user_anime_data;
create policy "Création de ses propres données"
  on public.user_anime_data
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Mise à jour de ses propres données" on public.user_anime_data;
create policy "Mise à jour de ses propres données"
  on public.user_anime_data
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Suppression de ses propres données" on public.user_anime_data;
create policy "Suppression de ses propres données"
  on public.user_anime_data
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);
