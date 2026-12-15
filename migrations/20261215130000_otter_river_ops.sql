create table public.otter_observations (
  id bigint generated always as identity primary key,
  user_id text not null default auth.uid(),
  otter_name text not null check (length(otter_name) between 1 and 80),
  river text not null check (length(river) between 1 and 120),
  behavior text not null check (behavior in ('foraging', 'rafting', 'playing', 'denning', 'traveling')),
  notes text not null default '',
  observed_at timestamptz not null,
  created_at timestamptz not null default now()
);

alter table public.otter_observations enable row level security;

create policy "Owners read their observations" on public.otter_observations
  for select to authenticated using (user_id = auth.uid());

create policy "Owners add observations" on public.otter_observations
  for insert to authenticated with check (user_id = auth.uid());

create policy "Owners update their observations" on public.otter_observations
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "Owners delete their observations" on public.otter_observations
  for delete to authenticated using (user_id = auth.uid());

grant select, insert, update, delete on public.otter_observations to authenticated;

create table public.ergo_briefs (
  id bigint generated always as identity primary key,
  user_id text not null default auth.uid(),
  title text not null check (length(title) between 1 and 120),
  prompt text not null,
  response text not null,
  model_id text not null,
  created_at timestamptz not null default now()
);

alter table public.ergo_briefs enable row level security;

create policy "Owners read their Ergo briefs" on public.ergo_briefs
  for select to authenticated using (user_id = auth.uid());

create policy "Owners save Ergo briefs" on public.ergo_briefs
  for insert to authenticated with check (user_id = auth.uid());

create policy "Owners delete their Ergo briefs" on public.ergo_briefs
  for delete to authenticated using (user_id = auth.uid());

grant select, insert, delete on public.ergo_briefs to authenticated;
