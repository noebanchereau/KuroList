-- KuroList — Schéma Supabase pour la synchronisation cloud par utilisateur
-- À exécuter une seule fois dans : Supabase Dashboard -> SQL Editor -> New query

create table if not exists public.user_anime_data (
  user_id uuid primary key references auth.users(id) on delete cascade,
  anime_list jsonb not null default '[]'::jsonb,
  settings jsonb not null default '{}'::jsonb,
  dismissed_alerts jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

-- Sécurité : chaque utilisateur ne peut lire/modifier QUE ses propres données
alter table public.user_anime_data enable row level security;

drop policy if exists "Lecture de ses propres données" on public.user_anime_data;
create policy "Lecture de ses propres données"
  on public.user_anime_data
  for select
  using (auth.uid() = user_id);

drop policy if exists "Création de ses propres données" on public.user_anime_data;
create policy "Création de ses propres données"
  on public.user_anime_data
  for insert
  with check (auth.uid() = user_id);

drop policy if exists "Mise à jour de ses propres données" on public.user_anime_data;
create policy "Mise à jour de ses propres données"
  on public.user_anime_data
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Suppression de ses propres données" on public.user_anime_data;
create policy "Suppression de ses propres données"
  on public.user_anime_data
  for delete
  using (auth.uid() = user_id);
