create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create function private.in_squad_of(p_owner uuid) returns boolean
  language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.squad_members m where m.owner_id = p_owner and m.member_id = auth.uid());
$$;
revoke all on function private.in_squad_of(uuid) from public, anon;
grant execute on function private.in_squad_of(uuid) to authenticated;

drop policy "stories visibles selon l'audience et l'expiration" on public.stories;
create policy "stories visibles selon l'audience et l'expiration" on public.stories
  for select to authenticated using (
    expires_at > now() and deleted_at is null and not hidden_by_moderation
    and (audience = 'public' or author_id = (select auth.uid()) or private.in_squad_of(author_id))
  );
drop function public.in_squad_of(uuid);
