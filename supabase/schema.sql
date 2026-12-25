-- KuroList V1 — Schéma Supabase complet (Synchro Cloud + Profils + Système d'Amis)
-- Sécurité : RLS activée sur toutes les tables, accès strictement limité à authenticated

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
drop policy if exists "Lecture de la liste par les amis acceptés" on public.user_anime_data;
drop policy if exists "Lecture de ses données ou celles de ses amis acceptés" on public.user_anime_data;
create policy "Lecture de ses données ou celles de ses amis acceptés"
  on public.user_anime_data
  for select
  to authenticated
  using (
    (select auth.uid()) = user_id
    or (
      exists (
        select 1 from public.friendships f
        where f.status = 'accepted'
          and (
            (f.requester_id = (select auth.uid()) and f.addressee_id = user_anime_data.user_id)
            or
            (f.addressee_id = (select auth.uid()) and f.requester_id = user_anime_data.user_id)
          )
      )
      and exists (
        select 1 from public.profiles p
        where p.id = user_anime_data.user_id
          and p.show_list_to_friends = true
      )
    )
  );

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

-- =============================================================================
-- PROFILS PUBLICS (pour la recherche d'amis & l'affichage du profil)
-- =============================================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null check (char_length(trim(username)) between 2 and 32),
  friend_code text not null unique check (friend_code ~ '^KURO-[A-Z0-9]{4,8}$'),
  avatar_url text,
  bio text not null default '' check (char_length(bio) <= 180),
  show_list_to_friends boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop index if exists public.profiles_username_lower_idx;
create unique index if not exists profiles_username_lower_unique_idx
  on public.profiles (lower(trim(username)));

alter table public.profiles enable row level security;

revoke all on public.profiles from anon;
grant select, insert, update, delete on public.profiles to authenticated;

drop policy if exists "Lecture des profils entre membres" on public.profiles;
create policy "Lecture des profils entre membres"
  on public.profiles
  for select
  to authenticated
  using (true);

drop policy if exists "Création de son propre profil" on public.profiles;
create policy "Création de son propre profil"
  on public.profiles
  for insert
  to authenticated
  with check ((select auth.uid()) = id);

drop policy if exists "Mise à jour de son propre profil" on public.profiles;
create policy "Mise à jour de son propre profil"
  on public.profiles
  for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

drop policy if exists "Suppression de son propre profil" on public.profiles;
create policy "Suppression de son propre profil"
  on public.profiles
  for delete
  to authenticated
  using ((select auth.uid()) = id);

-- =============================================================================
-- AMITIÉS (demandes en attente & amis acceptés)
-- =============================================================================
create table if not exists public.friendships (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles(id) on delete cascade,
  addressee_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint friendships_no_self check (requester_id <> addressee_id)
);

create unique index if not exists friendships_pair_unique_idx
  on public.friendships (least(requester_id, addressee_id), greatest(requester_id, addressee_id));

create index if not exists friendships_requester_idx on public.friendships (requester_id);
create index if not exists friendships_addressee_idx on public.friendships (addressee_id);

alter table public.friendships enable row level security;

revoke all on public.friendships from anon;
grant select, insert, update, delete on public.friendships to authenticated;

drop policy if exists "Lecture de ses propres amitiés" on public.friendships;
create policy "Lecture de ses propres amitiés"
  on public.friendships
  for select
  to authenticated
  using ((select auth.uid()) = requester_id or (select auth.uid()) = addressee_id);

drop policy if exists "Envoyer une demande d'ami" on public.friendships;
create policy "Envoyer une demande d'ami"
  on public.friendships
  for insert
  to authenticated
  with check ((select auth.uid()) = requester_id and status = 'pending');

drop policy if exists "Accepter une demande d'ami reçue" on public.friendships;
create policy "Accepter une demande d'ami reçue"
  on public.friendships
  for update
  to authenticated
  using ((select auth.uid()) = addressee_id and status = 'pending')
  with check ((select auth.uid()) = addressee_id and status = 'accepted');

drop policy if exists "Supprimer ou refuser une amitié" on public.friendships;
create policy "Supprimer ou refuser une amitié"
  on public.friendships
  for delete
  to authenticated
  using ((select auth.uid()) = requester_id or (select auth.uid()) = addressee_id);

-- =============================================================================
-- UNICITÉ DU PSEUDO, SUPPRESSION DE COMPTE & PROFIL AUTO À L'INSCRIPTION
-- =============================================================================
create or replace function public.is_username_available(candidate text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    char_length(trim(coalesce(candidate, ''))) >= 2
    and not exists (
      select 1
      from public.profiles p
      where lower(trim(p.username)) = lower(trim(candidate))
        and (auth.uid() is null or p.id <> auth.uid())
    );
$$;

revoke all on function public.is_username_available(text) from public;
grant execute on function public.is_username_available(text) to anon, authenticated;

create or replace function public.delete_own_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Non authentifié';
  end if;

  delete from auth.users where id = v_uid;
end;
$$;

revoke all on function public.delete_own_account() from public, anon;
grant execute on function public.delete_own_account() to authenticated;

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
  v_avatar text;
  v_code text;
begin
  v_name := left(
    trim(
      coalesce(
        nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
        nullif(trim(new.raw_user_meta_data->>'display_name'), ''),
        nullif(trim(split_part(coalesce(new.email, ''), '@', 1)), ''),
        'Membre'
      )
    ),
    32
  );

  if char_length(v_name) < 2 then
    v_name := v_name || 'k';
  end if;

  v_code := 'KURO-' || upper(substr(md5(new.id::text || gen_random_uuid()::text), 1, 6));
  v_avatar := 'https://api.dicebear.com/9.x/initials/svg?seed=' || replace(v_name, ' ', '%20') || '&backgroundColor=4f46e5,7c3aed,0891b2&textColor=ffffff';

  insert into public.profiles (id, username, friend_code, avatar_url)
  values (new.id, v_name, v_code, v_avatar);

  return new;
end;
$$;

revoke all on function public.handle_new_auth_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_auth_user();
