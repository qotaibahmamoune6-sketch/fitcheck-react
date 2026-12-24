-- Phase 42 fix: the profiles rule read public.blocks, whose insert rule reads public.profiles:
-- Postgres refused with "infinite recursion detected". The profiles rule now asks a function instead.
create function private.i_blocked(p_other uuid) returns boolean
  language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.blocks b where b.blocker_id = auth.uid() and b.blocked_id = p_other);
$$;
revoke all on function private.i_blocked(uuid) from public, anon;
grant execute on function private.i_blocked(uuid) to authenticated;

drop policy "profils : soi, auteurs de stories visibles, membres de ma Squad, personnes bloquées" on public.profiles;
create policy "profils : soi, auteurs de stories visibles, membres de ma Squad, personnes bloquées" on public.profiles
  for select to authenticated using (
    id = (select auth.uid())
    or exists (select 1 from public.stories s where s.author_id = profiles.id)
    or exists (select 1 from public.squad_members m where m.owner_id = (select auth.uid()) and m.member_id = profiles.id)
    or private.i_blocked(profiles.id)
  );
