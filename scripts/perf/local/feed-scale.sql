-- Synthetic fixture for the isolated PostgreSQL container in feed-scale.mjs.
create table public.club_members (
  club_id uuid not null,
  user_id uuid not null,
  primary key (club_id, user_id)
);
create index on public.club_members(user_id);
alter table public.club_members enable row level security;
create policy visible_members on public.club_members for select to authenticated
  using (club_id <> md5('hidden')::uuid or user_id = (select auth.uid()));
alter table public.friendships enable row level security;
create policy involved on public.friendships for select to authenticated
  using (requester_id = (select auth.uid()) or recipient_id = (select auth.uid()));
grant select on public.friendships, public.club_members to authenticated;

-- A mixed run supplies real loopback GoTrue identities for the first actors.
create temp table if not exists feed_sessions (n integer primary key, id uuid not null);
create table actors as
select n, coalesce(s.id, md5('user' || n)::uuid) as id
from generate_series(1, 100000) n left join feed_sessions s using (n);
alter table actors add primary key (n);
alter table actors enable row level security;

-- Twenty neighbours per regular account. Reserve three viewers of different degrees.
insert into public.friendships
select a.id, b.id, 'accepted'
from actors a cross join generate_series(1,10) step
join actors b on b.n = 4 + (a.n - 4 + step) % 99997
where a.n > 3;

insert into public.friendships
select case when b.n % 2 = 0 then a.id else b.id end,
       case when b.n % 2 = 0 then b.id else a.id end, 'accepted'
from actors a join actors b on b.n between 4 and 3 + (case a.n when 1 then 1 when 2 then 50 else 500 end)
where a.n <= 3;

create unique index friendships_unique_pair on public.friendships(requester_id, recipient_id);
create index on public.friendships(requester_id, status);
create index on public.friendships(recipient_id, status);
insert into public.club_members select md5('large')::uuid, id from actors where n <= 50000;
insert into public.club_members select md5('club' || (n % 777))::uuid, id from actors;

insert into comidas.businesses
select md5('shop' || n)::uuid, 'shop ' || n, 'shop-' || n, null, n % 10 <> 0, null
from generate_series(1, 100) n;
insert into comidas.business_follows
select a.id, md5('shop' || s.n)::uuid from actors a cross join generate_series(1, 10) s(n)
where a.n <= 3;
create unique index on comidas.business_follows(user_id, business_id);

-- User 4 has 50,000 extra posts so a deep cursor must skip a prolific friend's history.
insert into public.posts(id, author_id, content, privacy, created_at, business_id, blog_id, page_id)
select md5('post' || n)::uuid, author.id,
       repeat('x', 120), case n % 7 when 0 then 'private' when 1 then 'friends' else 'public' end,
       '2026-12-01'::timestamptz - (n / 8) * interval '1 second',
       case when n % 20 = 0 then md5('shop' || (1 + (n / 20) % 100))::uuid end,
       case when n % 41 = 0 then md5('blog')::uuid end,
       case when n % 43 = 0 then md5('page')::uuid end
from generate_series(1, 1000000) n
join actors as author(num, id)
  on author.num = case when n % 20 = 1 then 4 else 1 + (n::bigint * 7919 + n / 100000) % 100000 end;

create index idx_posts_author_created on public.posts (author_id, created_at desc);
create index idx_posts_privacy_created on public.posts (privacy, created_at desc);
create index posts_business_id_idx on public.posts (business_id) where business_id is not null;
analyze posts, friendships, club_members, comidas.businesses, comidas.business_follows;
