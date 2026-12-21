-- Phase 40 — access rules review.

-- 1. Profiles: no directory of members. A profile is readable only by its owner, by people who can see
--    at least one of that person's stories (stories rules apply inside the subquery), and by the owner of a
--    Squad that person is in. Before: every signed-in account could list every pseudo and bio.
drop policy "profils lisibles par les comptes connectés" on public.profiles;
create policy "profils : soi, auteurs de stories visibles, membres de ma Squad" on public.profiles
  for select to authenticated using (
    id = (select auth.uid())
    or exists (select 1 from public.stories s where s.author_id = profiles.id)
    or exists (select 1 from public.squad_members m where m.owner_id = (select auth.uid()) and m.member_id = profiles.id)
  );

-- 2. Stories: only the columns the app shows. The author's time zone (a rough location), the photo path
--    and the moderation fields are no longer readable through the API. publish_story still returns them to the author.
revoke select on public.stories from authenticated;
grant select (id, author_id, format, audience, occasion, alt_text, published_at, expires_at) on public.stories to authenticated;

-- 3. Squad shared only within the same age band (proposal D24): an 18+ account and a 15-17 account can be in
--    each other's list, but Squad stories are not shared between them. Nothing tells the owner which member
--    is concerned, so a refusal never reveals someone's age band.
create or replace function private.in_squad_of(p_owner uuid) returns boolean
  language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.squad_members m
    join public.private_profiles po on po.id = m.owner_id
    join public.private_profiles pm on pm.id = m.member_id
    where m.owner_id = p_owner and m.member_id = auth.uid() and po.age_band = pm.age_band
  );
$$;

-- 4. Squad: 50 members at most.
create function private.squad_guard() returns trigger
  language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.squad_members m where m.owner_id = new.owner_id) >= 50 then
    raise exception 'fitcheck:too_many';
  end if;
  return new;
end;
$$;
revoke all on function private.squad_guard() from public, anon, authenticated;
create trigger squad_guard before insert on public.squad_members
  for each row execute function private.squad_guard();
alter table public.squad_members alter column owner_id set default auth.uid();
notify pgrst, 'reload schema';
