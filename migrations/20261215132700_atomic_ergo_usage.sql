create or replace function public.consume_ergo_usage(max_requests integer, usage_model_id text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id text;
  recent_count integer;
begin
  current_user_id := auth.uid();
  if current_user_id is null then
    return false;
  end if;

  perform pg_advisory_xact_lock(hashtext(current_user_id));

  select count(*) into recent_count
  from public.ergo_usage_events
  where user_id = current_user_id
    and created_at >= now() - interval '1 hour';

  if recent_count >= max_requests then
    return false;
  end if;

  insert into public.ergo_usage_events (user_id, model_id)
  values (current_user_id, usage_model_id);
  return true;
end;
$$;

revoke all on function public.consume_ergo_usage(integer, text) from public;
grant execute on function public.consume_ergo_usage(integer, text) to authenticated;
