// Run only inside the disposable stack provisioned by run.sh.
import { execFileSync } from 'node:child_process';
import { readFileSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname } from 'node:path';

const lab = realpathSync('.');
const project = basename(lab);
if (dirname(lab) !== realpathSync(tmpdir()) || !/^ybperf[a-zA-Z0-9]+$/.test(project)) {
  throw Error('Expected a disposable local chat lab');
}

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const fixture = read('../../../supabase/tests/timeline/schema.sql');
// The local Supabase stack already owns the roles and auth schema.
const start = fixture.indexOf('CREATE TABLE public.friendships');
if (start < 0) throw Error('Unexpected timeline fixture');
const migrations = '../../../supabase/migrations/';
const sql = `
begin;
create schema comidas;
${fixture.slice(start)}
${read(migrations + '20261011082601_add_timeline_cursor_pagination.sql')}
create temp table feed_sessions as select row_number() over (order by id)::int as n, id from auth.users;
${read('feed-scale.sql')}
${read(migrations + '20261224233515_scale_feed_reads.sql')}
${read(migrations + '20261224235827_plan_suggestions_by_page_size.sql')}
create table public.profiles (
  id uuid primary key, username text, first_name text, last_name text, avatar_url text, avatar_cloudflare_id text
);
insert into public.profiles (id, username) select id, 'actor-' || n from actors;
create table public.reactions (post_id uuid, user_id uuid, type text, primary key (user_id, post_id));
alter table public.profiles enable row level security;
alter table public.reactions enable row level security;
create policy profiles_read on public.profiles for select to authenticated using ((select auth.uid()) is not null);
create policy reactions_read on public.reactions for select to authenticated using (user_id = (select auth.uid()));
grant select on public.profiles, public.reactions to authenticated;
analyze public.profiles;
select (select count(*) from feed_sessions) as sessions, (select count(*) from profiles) as profiles,
       (select count(*) from posts) as posts, (select count(*) from friendships) as friendships;
commit;
`;
execFileSync('docker', ['exec', '-i', 'supabase_db_' + project, 'psql', '-Xq', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1'],
  { input: sql, stdio: ['pipe', 'inherit', 'inherit'] });
