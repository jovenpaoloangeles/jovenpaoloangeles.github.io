-- Messages visitors leave for Joven, and questions the chat could not answer.
create table public.chat_inbox (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  kind text not null check (kind in ('message', 'question')),
  name text,
  email text,
  body text not null
);
-- No policies on purpose: only the two functions below touch it.
alter table public.chat_inbox enable row level security;
revoke all on public.chat_inbox from anon, authenticated;
grant select, insert, delete on public.chat_inbox to service_role;

-- Returns false when the day is full, so a flood cannot fill the free database.
create function public.add_chat_inbox(p_kind text, p_body text, p_name text default null, p_email text default null)
returns boolean
language plpgsql
set search_path = ''
as $$
begin
  delete from public.chat_inbox where created_at < now() - interval '90 days';
  if (select count(*) from public.chat_inbox
      where kind = p_kind and created_at > now() - interval '1 day') >= 100 then
    return false;
  end if;
  insert into public.chat_inbox (kind, body, name, email) values (p_kind, p_body, p_name, p_email);
  return true;
end;
$$;
revoke execute on function public.add_chat_inbox(text, text, text, text) from public, anon, authenticated;
grant execute on function public.add_chat_inbox(text, text, text, text) to service_role;

-- Read by a script on the homeserver. The token is 256 random bits kept there;
-- only its hash is here, so this file can be public.
create function public.read_chat_inbox(p_token text, p_after bigint)
returns setof public.chat_inbox
language plpgsql stable security definer
set search_path = ''
as $$
begin
  if encode(sha256(convert_to(p_token, 'UTF8')), 'hex') <> '989fcb45944165188ff1d894af483c4f65b742cf63da18e968465b1ad53f034e' then
    raise exception 'wrong token' using errcode = '42501';
  end if;
  return query select * from public.chat_inbox where id > p_after order by id limit 200;
end;
$$;
revoke execute on function public.read_chat_inbox(text, bigint) from public, authenticated;
grant execute on function public.read_chat_inbox(text, bigint) to anon;
