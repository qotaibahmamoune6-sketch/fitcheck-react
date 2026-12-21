-- Phases 37 to 39: likes/passes, reactions and private collections kept on the server.
-- (PostgREST upserts update every column sent, hence story_id in the update grants; the policies re-check it.)
-- Every table refers to a story; "the story is visible" is checked by reading public.stories
-- inside the policy, so the stories rules (audience, Squad, expiry, moderation) apply unchanged.

-- ---------- Phase 37: J'aime / Passer, private to the viewer ----------
create table public.swipes (
  viewer_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  story_id uuid not null references public.stories(id) on delete cascade,
  choice text not null check (choice in ('like', 'pass')),
  created_at timestamptz not null default now(),
  primary key (viewer_id, story_id)
);
create index swipes_story_idx on public.swipes (story_id);

-- ---------- Phase 38: reactions, one per person and story ----------
create table public.reactions (
  story_id uuid not null references public.stories(id) on delete cascade,
  reactor_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('fire', 'hundred', 'ice', 'skull')),
  show_name boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (story_id, reactor_id)
);
create index reactions_reactor_idx on public.reactions (reactor_id, created_at);

-- ---------- Phase 39: "Enregistrés" and named collections, private to their owner ----------
create table public.saved_looks (
  owner_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  story_id uuid not null references public.stories(id) on delete cascade,
  added_at timestamptz not null default now(),
  primary key (owner_id, story_id)
);
create index saved_looks_story_idx on public.saved_looks (story_id);

create table public.collections (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  name text not null check (name = btrim(name) and char_length(name) between 1 and 30),
  created_at timestamptz not null default now()
);
create unique index collections_owner_name_idx on public.collections (owner_id, lower(name));

create table public.collection_items (
  collection_id uuid not null references public.collections(id) on delete cascade,
  story_id uuid not null references public.stories(id) on delete cascade,
  added_at timestamptz not null default now(),
  primary key (collection_id, story_id)
);
create index collection_items_story_idx on public.collection_items (story_id);

-- ---------- Rights: nothing for visitors; members act only on their own rows ----------
revoke all on public.swipes, public.reactions, public.saved_looks, public.collections, public.collection_items from anon, authenticated;
grant select, insert, update (story_id, choice, created_at) on public.swipes to authenticated;
grant select, insert, update (story_id, kind, created_at), delete on public.reactions to authenticated;
grant select, insert, delete on public.saved_looks to authenticated;
grant select, insert, update (name) on public.collections to authenticated;
grant select, insert, delete on public.collection_items to authenticated;

alter table public.swipes enable row level security;
alter table public.reactions enable row level security;
alter table public.saved_looks enable row level security;
alter table public.collections enable row level security;
alter table public.collection_items enable row level security;

create policy "swipes : soi seulement (lecture)" on public.swipes for select to authenticated
  using (viewer_id = (select auth.uid()));
create policy "swipes : story visible, pas la sienne" on public.swipes for insert to authenticated
  with check (viewer_id = (select auth.uid())
    and exists (select 1 from public.stories s where s.id = story_id and s.author_id <> (select auth.uid())));
create policy "swipes : changer sa décision" on public.swipes for update to authenticated
  using (viewer_id = (select auth.uid()))
  with check (viewer_id = (select auth.uid())
    and exists (select 1 from public.stories s where s.id = story_id and s.author_id <> (select auth.uid())));

-- The author never reads this table: who reacted comes only from reactions_on_my_story().
create policy "réactions : les siennes (lecture)" on public.reactions for select to authenticated
  using (reactor_id = (select auth.uid()));
create policy "réactions : story visible, pas la sienne" on public.reactions for insert to authenticated
  with check (reactor_id = (select auth.uid())
    and exists (select 1 from public.stories s where s.id = story_id and s.author_id <> (select auth.uid())));
create policy "réactions : changer la sienne" on public.reactions for update to authenticated
  using (reactor_id = (select auth.uid()))
  with check (reactor_id = (select auth.uid())
    and exists (select 1 from public.stories s where s.id = story_id and s.author_id <> (select auth.uid())));
create policy "réactions : retirer la sienne" on public.reactions for delete to authenticated
  using (reactor_id = (select auth.uid()));

create policy "enregistrés : soi seulement, stories encore visibles" on public.saved_looks for select to authenticated
  using (owner_id = (select auth.uid()) and exists (select 1 from public.stories s where s.id = story_id));
create policy "enregistrés : ajouter une story visible" on public.saved_looks for insert to authenticated
  with check (owner_id = (select auth.uid()) and exists (select 1 from public.stories s where s.id = story_id));
create policy "enregistrés : retirer" on public.saved_looks for delete to authenticated
  using (owner_id = (select auth.uid()));

create policy "collections : soi seulement (lecture)" on public.collections for select to authenticated
  using (owner_id = (select auth.uid()));
create policy "collections : créer" on public.collections for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy "collections : renommer" on public.collections for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

create policy "collection_items : soi seulement, stories encore visibles" on public.collection_items for select to authenticated
  using (exists (select 1 from public.collections c where c.id = collection_id and c.owner_id = (select auth.uid()))
    and exists (select 1 from public.stories s where s.id = story_id));
create policy "collection_items : ajouter une story visible" on public.collection_items for insert to authenticated
  with check (exists (select 1 from public.collections c where c.id = collection_id and c.owner_id = (select auth.uid()))
    and exists (select 1 from public.stories s where s.id = story_id));
create policy "collection_items : retirer" on public.collection_items for delete to authenticated
  using (exists (select 1 from public.collections c where c.id = collection_id and c.owner_id = (select auth.uid())));

-- ---------- Limits and the name setting, enforced on the server ----------
-- The guard resets show_name and the time; it skips the internal update made when the setting changes.
create function private.reaction_guard() returns trigger
  language plpgsql security definer set search_path = '' as $$
begin
  if pg_trigger_depth() > 1 then return new; end if;
  if (select count(*) from public.reactions r
      where r.reactor_id = new.reactor_id and r.created_at > now() - interval '1 hour') >= 60 then
    raise exception 'fitcheck:too_many';
  end if;
  new.created_at := now();
  new.show_name := coalesce((select s.show_name_with_reactions from public.settings s where s.id = new.reactor_id), false);
  return new;
end;
$$;
revoke all on function private.reaction_guard() from public, anon, authenticated;
create trigger reactions_guard before insert or update on public.reactions
  for each row execute function private.reaction_guard();

-- When the setting changes, it applies to the reactions already sent (docs/DATA.md).
create function private.sync_reaction_names() returns trigger
  language plpgsql security definer set search_path = '' as $$
begin
  update public.reactions set show_name = new.show_name_with_reactions where reactor_id = new.id;
  return new;
end;
$$;
revoke all on function private.sync_reaction_names() from public, anon, authenticated;

create trigger settings_sync_reaction_names after update of show_name_with_reactions on public.settings
  for each row execute function private.sync_reaction_names();

create function private.collection_guard() returns trigger
  language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.collections c where c.owner_id = new.owner_id) >= 50 then
    raise exception 'fitcheck:too_many';
  end if;
  return new;
end;
$$;
revoke all on function private.collection_guard() from public, anon, authenticated;
create trigger collections_guard before insert on public.collections
  for each row execute function private.collection_guard();

-- ---------- What the author sees: the kind of each reaction, a pseudo only if the reactor chose it ----------
create function public.reactions_on_my_story(p_story uuid)
  returns table (kind text, pseudo text)
  language sql stable security definer set search_path = '' as $$
  select r.kind, case when r.show_name then p.pseudo end
  from public.reactions r
  join public.stories s on s.id = r.story_id
  join public.profiles p on p.id = r.reactor_id
  where r.story_id = p_story and s.author_id = auth.uid()
  order by r.created_at desc;
$$;
revoke all on function public.reactions_on_my_story(uuid) from public, anon;
grant execute on function public.reactions_on_my_story(uuid) to authenticated;
