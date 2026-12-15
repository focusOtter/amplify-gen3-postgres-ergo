create table public.ergo_usage_events (
  id bigint generated always as identity primary key,
  user_id text not null default auth.uid(),
  model_id text not null,
  created_at timestamptz not null default now()
);

alter table public.ergo_usage_events enable row level security;

create policy "Owners read their Ergo usage" on public.ergo_usage_events
  for select to authenticated using (user_id = auth.uid());

create policy "Owners record Ergo usage" on public.ergo_usage_events
  for insert to authenticated with check (user_id = auth.uid());

grant select, insert on public.ergo_usage_events to authenticated;
