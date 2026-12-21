-- Phase 40: "am I in this person's Squad?" is asked for every Squad story read; index it from the member side.
create index if not exists squad_members_member_idx on public.squad_members (member_id, owner_id);
