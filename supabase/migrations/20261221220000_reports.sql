-- Phase 41 — reporting a story or a profile.
-- A member can report what they can see; they read back only their own reports. Nobody else reads them
-- through the API: the moderation tools (phase 43) will. The reported person never learns who reported.

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  story_id uuid references public.stories(id) on delete set null,
  -- the reported person (the author, for a story); refers to the account, not to profiles, so the API keeps a single stories ↔ profiles link
  profile_id uuid not null references auth.users(id) on delete cascade,
  reason text not null check (reason in ('sexual', 'harassment', 'hate', 'violence', 'danger', 'spam', 'impersonation', 'other')),
  details text not null default '' check (char_length(details) <= 300),
  status text not null default 'open' check (status in ('open', 'handled', 'dismissed')),
  created_at timestamptz not null default now(),
  handled_at timestamptz,
  handled_by uuid references auth.users(id) on delete set null,
  decision_note text not null default '' check (char_length(decision_note) <= 500)
);
create index reports_open_idx on public.reports (status, created_at) where status = 'open';
create index reports_profile_idx on public.reports (profile_id);
create index reports_story_idx on public.reports (story_id);
create index reports_reporter_idx on public.reports (reporter_id, created_at);
-- One open report per person and per target.
create unique index reports_one_open_idx on public.reports (reporter_id, profile_id, coalesce(story_id, '00000000-0000-0000-0000-000000000000'::uuid)) where status = 'open';

revoke all on public.reports from anon, authenticated;
grant select (id, story_id, profile_id, reason, status, created_at) on public.reports to authenticated;
grant insert (story_id, profile_id, reason, details) on public.reports to authenticated;
alter table public.reports enable row level security;

create policy "signalements : les siens (lecture)" on public.reports for select to authenticated
  using (reporter_id = (select auth.uid()));
-- What you report must be something you can see: a visible story, or a profile you can read.
create policy "signalements : ce qu'on voit, pas soi-même" on public.reports for insert to authenticated
  with check (
    reporter_id = (select auth.uid()) and profile_id <> (select auth.uid())
    and exists (select 1 from public.profiles p where p.id = profile_id)
    and (story_id is null or exists (select 1 from public.stories s where s.id = story_id and s.author_id = profile_id))
  );

-- 20 reports per 24 h per person; the status fields are the server's.
create function private.report_guard() returns trigger
  language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.reports r where r.reporter_id = new.reporter_id and r.created_at > now() - interval '24 hours') >= 20 then
    raise exception 'fitcheck:too_many';
  end if;
  new.status := 'open'; new.created_at := now(); new.handled_at := null; new.handled_by := null; new.decision_note := '';
  new.details := btrim(new.details);
  return new;
end;
$$;
revoke all on function private.report_guard() from public, anon, authenticated;
create trigger reports_guard before insert on public.reports for each row execute function private.report_guard();
notify pgrst, 'reload schema';
