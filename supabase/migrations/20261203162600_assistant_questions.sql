-- VolleyVector — the in-app assistant's daily question allowance.
-- The ask-guide Edge Function answers how-to questions with Claude on the project's API key, so each account may
-- ask only so many questions a day. A row records when a question was asked and by whom, never what was asked.
-- Only the function writes or reads it, under the secret key: no client grant and no policy.

create table public.assistant_questions (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  asked_at timestamptz not null default now()
);

create index assistant_questions_user_idx on public.assistant_questions (user_id, asked_at desc);

alter table public.assistant_questions enable row level security;

revoke all on public.assistant_questions from anon, authenticated;
grant select, insert, delete on public.assistant_questions to service_role;

-- Claim one question for `uid` if they asked fewer than `daily_limit` in the last 24 hours. Rows older than that
-- are dropped on the way, so the table only ever holds a day of questions. Returns the questions left after this
-- one, or -1 when the allowance is used up. The advisory lock serialises one account's concurrent claims.
create or replace function public.claim_assistant_question(uid uuid, daily_limit integer) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  asked integer;
begin
  perform pg_advisory_xact_lock(hashtext('assistant:' || uid::text));
  delete from public.assistant_questions where user_id = uid and asked_at < now() - interval '24 hours';
  select count(*) into asked from public.assistant_questions where user_id = uid;
  if asked >= daily_limit then
    return -1;
  end if;
  insert into public.assistant_questions (user_id) values (uid);
  return daily_limit - asked - 1;
end;
$$;

revoke all on function public.claim_assistant_question(uuid, integer) from public, anon, authenticated;
grant execute on function public.claim_assistant_question(uuid, integer) to service_role;

notify pgrst, 'reload schema';
