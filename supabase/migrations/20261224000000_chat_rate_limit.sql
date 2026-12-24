-- Chat message limit, shared by every instance of the gemini-chat function.
create table public.chat_rate_limit (
  ip text primary key,
  hits timestamptz[] not null default '{}',
  last_hit timestamptz not null default now()
);
-- No policies on purpose: only the function's service role may touch it.
alter table public.chat_rate_limit enable row level security;
revoke all on public.chat_rate_limit from anon, authenticated;

-- Records one message for p_ip. Returns 0 when allowed, else seconds to wait.
create function public.take_chat_hit(p_ip text, p_max int, p_window_seconds int)
returns int
language plpgsql
set search_path = ''
as $$
declare
  win interval := make_interval(secs => p_window_seconds);
  recent timestamptz[];
begin
  -- Addresses are kept no longer than the window needs them.
  delete from public.chat_rate_limit where last_hit < now() - win and ip <> p_ip;

  -- The upsert locks the row, so parallel requests are counted one by one.
  insert into public.chat_rate_limit as c (ip) values (p_ip)
  on conflict (ip) do update set last_hit = now()
  returning array(select h from unnest(c.hits) h where h > now() - win order by h)
  into recent;

  if cardinality(recent) >= p_max then
    return greatest(1, ceil(extract(epoch from recent[1] + win - now())))::int;
  end if;

  update public.chat_rate_limit set hits = recent || now() where ip = p_ip;
  return 0;
end;
$$;
revoke execute on function public.take_chat_hit(text, int, int) from public, anon, authenticated;
grant execute on function public.take_chat_hit(text, int, int) to service_role;

-- Harmless query for the scheduled ping that stops the free project pausing.
create function public.keepalive() returns timestamptz
language sql stable
set search_path = ''
as $$ select now() $$;
grant execute on function public.keepalive() to anon;
