-- FitCheck — phases 33-35 : comptes, profils, réglages, Squad, stories (sans photo : phase 36).

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  pseudo text not null unique check (pseudo ~ '^[a-z0-9._]{3,20}$'),
  avatar_color text not null default '#1f6f5c' check (avatar_color ~ '^#[0-9a-f]{6}$'),
  bio text not null default '' check (char_length(bio) <= 80),
  created_at timestamptz not null default now()
);

-- Données visibles par la personne seule (et l'équipe via le tableau de bord) : jamais par les autres comptes.
create table public.private_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  age_band text not null check (age_band in ('15-17', '18+')),
  rules_version text not null,
  rules_accepted_at timestamptz not null default now()
);

create table public.settings (
  id uuid primary key references auth.users(id) on delete cascade,
  show_name_with_reactions boolean not null default false
);

create table public.squad_members (
  owner_id uuid not null references public.profiles(id) on delete cascade,
  member_id uuid not null references public.profiles(id) on delete cascade,
  added_at timestamptz not null default now(),
  primary key (owner_id, member_id),
  check (owner_id <> member_id)
);

create table public.stories (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  format text not null check (format in ('mstory', 'dstory')),
  audience text not null check (audience in ('squad', 'public')),
  occasion text not null check (occasion in ('École', 'Soirée', 'Week-end', 'Plage', 'Sport')),
  alt_text text not null default '' check (char_length(alt_text) <= 100),
  image_path text,
  author_tz text not null,
  published_at timestamptz not null default now(),
  expires_at timestamptz not null,
  deleted_at timestamptz,
  hidden_by_moderation boolean not null default false,
  check (expires_at > published_at)
);
create index stories_visible_idx on public.stories (expires_at desc);
create index stories_author_idx on public.stories (author_id, published_at desc);

-- Aucune permission pour les visiteurs non connectés ; les connectés passent par les règles par ligne.
revoke all on public.profiles, public.private_profiles, public.settings, public.squad_members, public.stories from anon;
revoke all on public.profiles, public.private_profiles, public.settings, public.squad_members, public.stories from authenticated;
grant select on public.profiles, public.private_profiles, public.settings, public.squad_members, public.stories to authenticated;
grant update (bio) on public.profiles to authenticated;
grant update (show_name_with_reactions) on public.settings to authenticated;
grant insert, delete on public.squad_members to authenticated;

alter table public.profiles enable row level security;
alter table public.private_profiles enable row level security;
alter table public.settings enable row level security;
alter table public.squad_members enable row level security;
alter table public.stories enable row level security;

create policy "profils lisibles par les comptes connectés" on public.profiles
  for select to authenticated using (true);
create policy "bio modifiable par son auteur" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "données privées : soi seulement" on public.private_profiles
  for select to authenticated using (id = (select auth.uid()));

create policy "réglages : soi seulement (lecture)" on public.settings
  for select to authenticated using (id = (select auth.uid()));
create policy "réglages : soi seulement (modification)" on public.settings
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "Squad : le propriétaire lit sa liste" on public.squad_members
  for select to authenticated using (owner_id = (select auth.uid()));
create policy "Squad : le propriétaire ajoute" on public.squad_members
  for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "Squad : le propriétaire retire" on public.squad_members
  for delete to authenticated using (owner_id = (select auth.uid()));

-- Appartenance à une Squad, lue sans exposer les listes des autres.
create function public.in_squad_of(p_owner uuid) returns boolean
  language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.squad_members m where m.owner_id = p_owner and m.member_id = auth.uid());
$$;
revoke all on function public.in_squad_of(uuid) from public, anon;
grant execute on function public.in_squad_of(uuid) to authenticated;

create policy "stories visibles selon l'audience et l'expiration" on public.stories
  for select to authenticated using (
    expires_at > now() and deleted_at is null and not hidden_by_moderation
    and (audience = 'public' or author_id = (select auth.uid()) or public.in_squad_of(author_id))
  );
-- Pas de politique d'insertion : la publication passe uniquement par publish_story().

-- Pseudo libre ? (appelée avant l'inscription, donc ouverte aux visiteurs)
create function public.pseudo_available(p_pseudo text) returns boolean
  language sql stable security definer set search_path = '' as $$
  select p_pseudo ~ '^[a-z0-9._]{3,20}$' and not exists (select 1 from public.profiles where pseudo = p_pseudo);
$$;
revoke all on function public.pseudo_available(text) from public;
grant execute on function public.pseudo_available(text) to anon, authenticated;

-- Création du profil à l'inscription. Sans pseudo valide, tranche d'âge et acceptation des règles,
-- l'inscription est refusée par le serveur (et pas seulement par l'interface).
create function public.handle_new_user() returns trigger
  language plpgsql security definer set search_path = '' as $$
declare
  v_pseudo text := lower(coalesce(new.raw_user_meta_data->>'pseudo', ''));
  v_band text := coalesce(new.raw_user_meta_data->>'age_band', '');
  v_rules text := coalesce(new.raw_user_meta_data->>'rules_version', '');
  v_colors text[] := array['#1f6f5c','#c4532d','#3a5a8c','#8a5a9c','#5c7a3a','#a0522d','#2f6f7a'];
begin
  if v_pseudo !~ '^[a-z0-9._]{3,20}$' then raise exception 'fitcheck: pseudo invalide'; end if;
  if v_band not in ('15-17', '18+') then raise exception 'fitcheck: tranche d''âge invalide'; end if;
  if v_rules = '' then raise exception 'fitcheck: règles non acceptées'; end if;
  insert into public.profiles (id, pseudo, avatar_color)
    values (new.id, v_pseudo, v_colors[1 + floor(random() * array_length(v_colors, 1))::int]);
  insert into public.private_profiles (id, age_band, rules_version) values (new.id, v_band, v_rules);
  insert into public.settings (id) values (new.id);
  return new;
end;
$$;
revoke all on function public.handle_new_user() from public, anon, authenticated;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Publication. Le serveur fixe l'heure de publication et la fin de visibilité :
-- Mstory jusqu'à midi heure locale de l'auteur (refusée à moins d'une minute de midi), Dstory 24 h.
create function public.publish_story(p_format text, p_audience text, p_occasion text, p_alt text, p_tz text)
  returns public.stories
  language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_local timestamp;
  v_noon timestamp;
  v_expires timestamptz;
  v_row public.stories;
begin
  if v_uid is null or not exists (select 1 from public.profiles where id = v_uid) then
    raise exception 'fitcheck:not_signed_in';
  end if;
  if p_format not in ('mstory', 'dstory') or p_audience not in ('squad', 'public')
     or p_occasion not in ('École', 'Soirée', 'Week-end', 'Plage', 'Sport')
     or char_length(coalesce(p_alt, '')) > 100 then
    raise exception 'fitcheck:invalid';
  end if;
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = p_tz) then
    raise exception 'fitcheck:invalid_tz';
  end if;
  if (select count(*) from public.stories where author_id = v_uid and published_at > now() - interval '24 hours') >= 10 then
    raise exception 'fitcheck:too_many';
  end if;
  if p_format = 'mstory' then
    v_local := now() at time zone p_tz;
    v_noon := date_trunc('day', v_local) + interval '12 hours';
    if v_local > v_noon - interval '60 seconds' then raise exception 'fitcheck:mstory_closed'; end if;
    v_expires := v_noon at time zone p_tz;
  else
    v_expires := now() + interval '24 hours';
  end if;
  insert into public.stories (author_id, format, audience, occasion, alt_text, author_tz, expires_at)
    values (v_uid, p_format, p_audience, p_occasion, coalesce(p_alt, ''), p_tz, v_expires)
    returning * into v_row;
  return v_row;
end;
$$;
revoke all on function public.publish_story(text, text, text, text, text) from public, anon;
grant execute on function public.publish_story(text, text, text, text, text) to authenticated;
