-- Phase 42 — blocking. Between two people, if either blocked the other:
-- neither sees the other's stories (so no reaction, like, save or report of a story either),
-- they leave each other's Squad, and the reactions already sent between them are removed.
-- The blocked person is not told; they can only notice that the stories have gone.

create table public.blocks (
  blocker_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  -- to profiles (not auth.users) so the list can show the pseudo; blocks has no link to stories, so the
  -- stories ↔ profiles link of the API stays unique
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index blocks_blocked_idx on public.blocks (blocked_id, blocker_id);

revoke all on public.blocks from anon, authenticated;
grant select, delete on public.blocks to authenticated;
grant insert (blocked_id) on public.blocks to authenticated;
alter table public.blocks enable row level security;

create policy "blocages : les siens (lecture)" on public.blocks for select to authenticated
  using (blocker_id = (select auth.uid()));
create policy "blocages : bloquer quelqu'un qu'on voit" on public.blocks for insert to authenticated
  with check (blocker_id = (select auth.uid()) and exists (select 1 from public.profiles p where p.id = blocked_id));
create policy "blocages : débloquer" on public.blocks for delete to authenticated
  using (blocker_id = (select auth.uid()));

-- Is there a block, in either direction, between me and this person?
create function private.blocked_between(p_other uuid) returns boolean
  language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.blocks b
    where (b.blocker_id = auth.uid() and b.blocked_id = p_other)
       or (b.blocker_id = p_other and b.blocked_id = auth.uid())
  );
$$;
revoke all on function private.blocked_between(uuid) from public, anon;
grant execute on function private.blocked_between(uuid) to authenticated;

-- Stories: the third condition of docs/DATA.md §4.
drop policy "stories visibles selon l'audience et l'expiration" on public.stories;
create policy "stories visibles selon l'audience et l'expiration" on public.stories
  for select to authenticated using (
    expires_at > now() and deleted_at is null and not hidden_by_moderation
    and (audience = 'public' or author_id = (select auth.uid()) or private.in_squad_of(author_id))
    and (author_id = (select auth.uid()) or not private.blocked_between(author_id))
  );

-- Profiles: I can still read the profile of someone I blocked (to unblock or report them).
drop policy "profils : soi, auteurs de stories visibles, membres de ma Squad" on public.profiles;
create policy "profils : soi, auteurs de stories visibles, membres de ma Squad, personnes bloquées" on public.profiles
  for select to authenticated using (
    id = (select auth.uid())
    or exists (select 1 from public.stories s where s.author_id = profiles.id)
    or exists (select 1 from public.squad_members m where m.owner_id = (select auth.uid()) and m.member_id = profiles.id)
    or exists (select 1 from public.blocks b where b.blocker_id = (select auth.uid()) and b.blocked_id = profiles.id)
  );

-- On block: leave each other's Squad, remove reactions between them. 200 blocks at most.
create function private.block_guard() returns trigger
  language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.blocks b where b.blocker_id = new.blocker_id) >= 200 then
    raise exception 'fitcheck:too_many';
  end if;
  new.created_at := now();
  return new;
end;
$$;
create function private.block_apply() returns trigger
  language plpgsql security definer set search_path = '' as $$
begin
  delete from public.squad_members
    where (owner_id = new.blocker_id and member_id = new.blocked_id) or (owner_id = new.blocked_id and member_id = new.blocker_id);
  delete from public.reactions r using public.stories s
    where s.id = r.story_id
      and ((r.reactor_id = new.blocked_id and s.author_id = new.blocker_id) or (r.reactor_id = new.blocker_id and s.author_id = new.blocked_id));
  return null;
end;
$$;
revoke all on function private.block_guard() from public, anon, authenticated;
revoke all on function private.block_apply() from public, anon, authenticated;
create trigger blocks_guard before insert on public.blocks for each row execute function private.block_guard();
create trigger blocks_apply after insert on public.blocks for each row execute function private.block_apply();

-- Squad: no adding someone you blocked or who blocked you (silently refused, like the age rule, so it reveals nothing).
create or replace function private.squad_guard() returns trigger
  language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.squad_members m where m.owner_id = new.owner_id) >= 50 then
    raise exception 'fitcheck:too_many';
  end if;
  if exists (select 1 from public.blocks b where (b.blocker_id = new.owner_id and b.blocked_id = new.member_id)
                                            or (b.blocker_id = new.member_id and b.blocked_id = new.owner_id)) then
    return null;
  end if;
  return new;
end;
$$;
notify pgrst, 'reload schema';
