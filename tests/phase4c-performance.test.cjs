const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
class ChatAccessError extends Error { constructor(status) { super('Unauthorized'); this.status = status; } }
function route(file, prisma, access = async () => ({ organizationId: 'org-A', userId: 'user-A' })) {
  const modules = {
    'next/server': { NextResponse: { json: (body, options = {}) => ({ body, status: options.status ?? 200, headers: options.headers }) } },
    '@/lib/chat/access': { chatAccess: access, ChatAccessError },
    '@/lib/prisma': { prisma },
    '@/lib/server/business-filters': { buildBusinessWhere: org => ({ organizationId: org }) },
  };
  const exports = {};
  const js = ts.transpileModule(read(file), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  vm.runInNewContext(js, { exports, require: id => { if (!(id in modules)) throw Error(id); return modules[id]; }, URL, console });
  return exports.GET;
}
const request = cursor => ({ url: 'http://localhost/api/businesses' + (cursor ? '?cursor=' + cursor : '') });
test('pagination returns every lead across multiple pages, including equal timestamps', async () => {
  const records = Array.from({ length: 45 }, (_, i) => ({ id: 'c' + String(1000000000 + 45 - i), favorites: i === 0 ? [{id:'fav'}] : [], createdAt: new Date('2026-01-01'), organizationId: 'org-A' }));
  let queries = 0;
  const get = route('app/api/businesses/route.ts', { business: {
    findFirst: async ({where}) => records.find(row => row.id === where.id && row.organizationId === where.organizationId),
    findMany: async args => {
      queries++;
      assert.equal(args.where.organizationId, 'org-A');
      assert.equal(args.include.favorites.where.userId, 'user-A');
      assert.equal(JSON.stringify(args.orderBy), JSON.stringify([{createdAt:'desc'}, {id:'desc'}]));
      const start = args.cursor ? records.findIndex(row => row.id === args.cursor.id) + args.skip : 0;
      return records.slice(start, start + args.take);
    },
  }});
  const ids = []; let cursor;
  do {
    const response = await get(request(cursor));
    assert.equal(response.status, 200);
    assert.equal(response.headers['Cache-Control'], 'private, no-store');
    if (!cursor) assert.equal(response.body.items[0].isFavorited, true);
    ids.push(...response.body.items.map(item => item.id));
    cursor = response.body.nextCursor;
    if (queries > 3) throw Error('Unexpected extra page');
  } while (cursor);
  assert.deepEqual(ids, records.map(row => row.id));
  assert.equal(queries, 3);
});
test('foreign and malformed cursors cannot query business list', async () => {
  const get = route('app/api/businesses/route.ts', { business: { findFirst: async ({where}) => {assert.equal(where.organizationId, 'org-A'); return null;}, findMany: async () => { throw Error('Must not query list'); } } });
  for (const cursor of ['bad', 'c1234567890']) assert.equal((await get(request(cursor))).status, 400);
});
test('stats uses two scoped data queries and preserves existing response', async () => {
  const calls = [];
  const get = route('app/api/stats/route.ts', {
    $queryRaw: async (parts, org) => {
      calls.push('aggregate'); assert.equal(org,'org-A');
      const sql = parts.join('?');
      assert.match(sql, /FROM "Business" WHERE "organizationId" = \?/);
      assert.match(sql, /FILTER .*"phone".*:space:/);
      return [{total:3,website:2,email:1,phone:2,rating:null}];
    },
    scrapeJob: { findMany: async args => {calls.push('jobs'); assert.equal(args.where.organizationId,'org-A'); assert.equal(args.take,5); return [{id:'job',location:'Lahore',keyword:'dentist',status:'COMPLETED',resultCount:3,createdAt:new Date('2026-01-01')}]; } },
  });
  const result = await get();
  assert.deepEqual(calls,['aggregate','jobs']);
  assert.equal(result.body.totalLeads,3); assert.equal(result.body.withWebsite,2); assert.equal(result.body.withEmail,1); assert.equal(result.body.withPhone,2); assert.equal(result.body.avgRating,0);
  assert.equal(result.body.recentJobs[0].createdAt,'2026-01-01T00:00:00.000Z');
  assert.equal(result.headers['Cache-Control'],'private, no-store');
});
test('unauthorized stats request fails before querying database', async () => {
  const get = route('app/api/stats/route.ts', {}, async () => { throw new ChatAccessError(403); });
  assert.equal((await get()).status,403);
});
test('dashboard has one stats request owner and no automatic retry after pagination failure', () => {
  assert.match(read('app/dashboard/components/dashboard-content.tsx'), /fetch\("\/api\/stats"/);
  for (const file of ['stats-overview.tsx','recent-activity.tsx']) assert.doesNotMatch(read('app/dashboard/components/'+file), /fetch\(/);
  assert.match(read('lib/hooks/use-businesses.ts'), /if \(!sentinel \|\| error \|\| !hasMore \|\| isLoading \|\| !cursorRef.current\) return/);
});
