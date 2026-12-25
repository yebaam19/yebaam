import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, test } from 'node:test';
import { addPost, asRequest, createFixture, postNumbers, uid, users } from './fixture.mjs';

const migration = (file) => readFile(new URL('../../migrations/' + file, import.meta.url), 'utf8');
const current = await migration('20261224233515_scale_feed_reads.sql') +
  await migration('20261224235827_plan_suggestions_by_page_size.sql');
const prior = await migration('20261011082601_add_timeline_cursor_pagination.sql');
let db;
before(async () => {
  db = await createFixture();
  await db.exec('alter default privileges in schema public grant execute on functions to anon, authenticated, service_role');
  await db.exec(prior);
  await db.exec(prior.replaceAll('get_timeline_posts_page', 'baseline_page'));
  await db.exec(`
    create table public.club_members (club_id uuid, user_id uuid, primary key (club_id, user_id));
    alter table public.club_members enable row level security;
    create policy visible_members on public.club_members for select to authenticated
      using (club_id <> '${uid(801)}' or user_id = (select auth.uid()));
    alter table public.friendships enable row level security;
    create policy involved on public.friendships for select to authenticated
      using (requester_id = (select auth.uid()) or recipient_id = (select auth.uid()));
    grant select on public.friendships, public.club_members to authenticated, service_role;
  `);
  await db.exec(current);
  await db.exec(current);
});
after(async () => { await db?.close(); });

const read = async (query, args = []) => (await db.query(query, args)).rows;
const page = (size, cursor, name = 'get_timeline_posts_page') =>
  read(`select * from public.${name}($1,$2,$3)`, [size, cursor?.created_at, cursor?.id].map(v => v ?? null));
const suggestions = (limit = 10, offset = 0) =>
  read('select * from public.get_suggested_posts($1, $2)', [limit, offset]);

test('plans suggestion pages per request without changing the caller or database defaults', async () => {
  const original = await read('show plan_cache_mode');
  const [fn] = await read(`select prosecdef, proconfig from pg_proc
    where oid = 'public.get_suggested_posts(integer,integer)'::regprocedure`);
  assert.equal(fn.prosecdef, false);
  assert.ok(fn.proconfig.includes('plan_cache_mode=force_custom_plan'));
  await asRequest(db, 'authenticated', users.a, async () => {
    for (const size of [1, 10, 20, 100, 4, 1, 10]) {
      const rows = await suggestions(size);
      assert.ok(rows.length <= size && rows.every(row => row.privacy === 'public'));
    }
    assert.deepEqual(await read('show plan_cache_mode'), original);
  });
});

test('only the session subject can read a personalized page', async () => {
  for (const query of [() => page(20), () => suggestions()]) {
    await assert.rejects(asRequest(db, 'anon', null, query), /permission denied/);
    assert.deepEqual(await asRequest(db, 'authenticated', null, query), []);
    assert.deepEqual(await asRequest(db, 'service_role', null, query), []);
  }
});

test('preserves every column and the global business cap across cursors, ties and reversed friendships', async () => {
  await db.query("insert into friendships values ($1, $2, 'accepted')", [users.b, users.a]);
  for (let n = 40; n < 50; n++) await addPost(db, { n, author: users.b, rank: 10 });
  for (const viewer of [users.a, users.b, users.c, users.e]) {
    await asRequest(db, 'authenticated', viewer, async () => {
      const reference = await page(101, null, 'baseline_page');
      const actual = [];
      for (let offset = 0; offset < reference.length; offset += 2) {
        const batch = await page(2, actual.at(-1));
        assert.deepEqual(batch, reference.slice(offset, offset + 2));
        actual.push(...batch);
      }
      assert.deepEqual(await page(2, actual.at(-1)), []);
      assert.deepEqual(actual, reference);
      if (viewer === users.a) {
        assert.deepEqual(postNumbers(actual.filter(p => p.business_id)), [29, 27, 26]);
        assert.ok(actual.every(p => !p.blog_id));
      }
    });
  }
});

test('excludes all visible clubmates, including the last of a large club, without bypassing RLS', async () => {
  await db.exec(`
    insert into club_members select '${uid(800)}', md5(n::text)::uuid from generate_series(1, 2000) n;
    insert into club_members values ('${uid(800)}','${users.a}'), ('${uid(800)}','${users.c}'),
      ('${uid(801)}','${users.a}'), ('${uid(801)}','${users.e}');
  `);
  await addPost(db, { n: 51, author: users.e });
  await addPost(db, { n: 52, author: users.d });
  await addPost(db, { n: 53, author: users.e, page: uid(900) });
  await addPost(db, { n: 54, author: users.e, blog: uid(901) });
  await addPost(db, { n: 55, author: users.c });
  await addPost(db, { n: 56, author: users.e, privacy: 'private' });
  await addPost(db, { n: 57, author: users.e, privacy: 'friends' });
  await asRequest(db, 'authenticated', users.a, async () => {
    assert.deepEqual(postNumbers(await suggestions()), [51]);
  });
  await db.query('delete from club_members where user_id = $1', [users.c]);
  await asRequest(db, 'authenticated', users.a, async () => {
    assert.deepEqual(postNumbers(await suggestions()), [55, 51, 7]);
    assert.deepEqual(postNumbers(await suggestions(1, 1)), [51]);
  });
});

test('caps both reads and honors a cursor when a newer post arrives', async () => {
  await db.exec(`
    insert into posts (id, author_id, privacy, created_at)
    select md5('post' || n)::uuid, '${users.c}', 'public', '2026-02-01'::timestamptz
    from generate_series(1, 120) n
  `);
  const first = await asRequest(db, 'authenticated', users.c, () => page(500));
  assert.equal(first.length, 101);
  await addPost(db, { n: 200, author: users.c, rank: 5000000 });
  await asRequest(db, 'authenticated', users.c, async () => {
    const rest = await page(101, first.at(-1));
    assert.deepEqual(rest, await page(101, first.at(-1), 'baseline_page'));
    assert.ok(rest.length > 0 && rest.every(row => !first.some(item => row.id === item.id)));
  });
  await asRequest(db, 'authenticated', users.a, async () => {
    assert.equal((await suggestions(500)).length, 100);
    assert.equal((await suggestions(0, -1)).length, 1);
  });
});
