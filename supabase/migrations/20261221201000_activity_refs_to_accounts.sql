-- swipes / reactions / saved_looks referenced public.profiles: with their link to public.stories, the API saw
-- several stories ↔ profiles paths and refused the "author:profiles(...)" embed (HTTP 300), which broke Fil.
-- They now refer to the account itself (auth.users, not exposed by the API): same cascade when an account is deleted.
alter table public.swipes drop constraint swipes_viewer_id_fkey,
  add constraint swipes_viewer_id_fkey foreign key (viewer_id) references auth.users(id) on delete cascade;
alter table public.reactions drop constraint reactions_reactor_id_fkey,
  add constraint reactions_reactor_id_fkey foreign key (reactor_id) references auth.users(id) on delete cascade;
alter table public.saved_looks drop constraint saved_looks_owner_id_fkey,
  add constraint saved_looks_owner_id_fkey foreign key (owner_id) references auth.users(id) on delete cascade;
alter table public.collections drop constraint collections_owner_id_fkey,
  add constraint collections_owner_id_fkey foreign key (owner_id) references auth.users(id) on delete cascade;
notify pgrst, 'reload schema';
