import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dispatchJira } from '../mods/jammaloo-board/jira/backend.mjs';

const site = 'https://workspace.atlassian.net';
const connection = { id: 'test', kind: 'api', site, auth: { kind: 'basic', usernameEnv: 'JIRA_USER', tokenEnv: 'JIRA_TOKEN' } };
const binding = { machine: null, repoRoot: '/repo', jira: { connectionId: 'test', project: 'APP' } };
const status = (id, name, key) => ({ id, name, statusCategory: { key } });
const todo = status('1', 'To Do', 'new'), done = status('2', 'Done', 'done'), review = status('3', 'Review', 'indeterminate');
const doneDestination = { statusId: '2', statusName: 'Done', statusGroup: 'done' };
const issue = { id: '41', key: 'APP-7', fields: { status: todo, summary: 'Implement feature' } };
const move = { issueId: '41', key: 'APP-7', fromStatusId: '1' };
const finish = { id: '17', name: 'Mark complete', to: done };
const input = (operation, fields) => ({ v: 1, operation, connection, binding, ...fields });

function fixture({ current = issue, transitions = [finish], postReply = { status: 204 }, canonicalSite = site, search } = {}) {
  const posts = [];
  const options = { env: { JIRA_USER: 'test@example.test', JIRA_TOKEN: 'fixture-token' }, api: { async request(url, args) {
    const { pathname, searchParams } = new URL(url);
    if (args.method === 'POST') {
      posts.push({ url, body: args.body, maxRedirects: args.maxRedirects });
      if (postReply instanceof Error) throw postReply;
      return postReply;
    }
    if (pathname.endsWith('/serverInfo')) return { baseUrl: canonicalSite };
    if (pathname.endsWith('/search/jql')) return search(searchParams);
    if (pathname.endsWith('/transitions')) {
      assert.equal(searchParams.get('expand'), 'transitions.fields');
      return { transitions };
    }
    assert.match(pathname, /\/issue\/41$/);
    return current;
  } } };
  return { run: (request) => dispatchJira(request, options), posts, options };
}

test('preview discovers an empty lane without writing, then a drop applies the exact available workflow transition', async () => {
  const { run, posts } = fixture({ transitions: [finish, { id: '19', to: review, hasScreen: true, fields: { assignee: { required: true } } }] });
  const preview = await run(input('transitions', { move }));
  assert.deepEqual(preview, { v: 1, ok: true, operation: 'transitions', destinations: [doneDestination] });
  assert.deepEqual(posts, []);
  const committed = await run(input('transition', { move: { ...move, ...doneDestination } }));
  assert.deepEqual(committed, { v: 1, ok: true, operation: 'transition', destination: doneDestination });
  assert.deepEqual(posts, [{ url: site + '/rest/api/3/issue/41/transitions', body: { transition: { id: '17' } }, maxRedirects: 0 }]);
});

test('no write when the issue changed, workflow is ambiguous, fields are required, or the target was replaced', async () => {
  for (const [settings, destination, expected] of [
    [{ current: { ...issue, fields: { status: review } } }, doneDestination, 'ISSUE_STATUS_CHANGED'],
    [{ transitions: [finish, { ...finish, id: '18' }] }, doneDestination, 'MOVE_UNAVAILABLE'],
    [{ transitions: [{ ...finish, hasScreen: true, fields: { resolution: { required: true } } }] }, doneDestination, 'MOVE_UNAVAILABLE'],
    [{ transitions: [{ ...finish, isAvailable: false }] }, doneDestination, 'MOVE_UNAVAILABLE'],
    [{ transitions: [{ ...finish, to: { ...done, id: '99' } }] }, doneDestination, 'MOVE_UNAVAILABLE'],
    [{ canonicalSite: 'https://another.atlassian.net' }, doneDestination, 'CANONICAL_SITE_REQUIRED'],
  ]) {
    const { run, posts } = fixture(settings);
    const reply = await run(input('transition', { move: { ...move, ...destination } }));
    assert.equal(reply.error?.code, expected);
    assert.deepEqual(posts, []);
  }
});

test('a rejected or unconfirmed write is not reported as a move and is not retried', async () => {
  for (const [postReply, expected] of [[Object.assign(new Error('Forbidden'), { status: 403 }), 'MOVE_REJECTED'], [new Error('Connection lost'), 'MOVE_UNCONFIRMED']]) {
    const { run, posts } = fixture({ postReply });
    const reply = await run(input('transition', { move: { ...move, ...doneDestination } }));
    assert.equal(reply.error?.code, expected);
    assert.equal(posts.length, 1);
  }
});

test('an MCP search profile cannot dispatch a workflow change', async () => {
  const { run, posts } = fixture();
  const readOnly = { id: 'test', kind: 'mcp-http', site, url: 'https://search.example.test/mcp', search: {
    tool: 'search', argsTemplate: {}, resultMapping: { issuesPath: 'issues', fields: { key: 'key' }, statusGroups: { todo: ['To Do'], inProgress: [], done: [] } },
  } };
  const reply = await run(input('transition', { connection: readOnly, move: { ...move, ...doneDestination } }));
  assert.equal(reply.error?.code, 'MOVE_READ_ONLY');
  assert.deepEqual(posts, []);
});

test('refresh reconciles Jira search after the move and carries reconciliation through paging', async () => {
  const { run, options } = fixture({ search(params) {
    assert.equal(params.get('reconcileIssues'), issue.id);
    return params.has('nextPageToken') ? { issues: [], isLast: true } : {
      issues: [{ ...issue, fields: { ...issue.fields, status: done } }], isLast: false, nextPageToken: 'more',
    };
  } });
  options.api.maxPages = 1;
  const first = await run(input('issues', { reconcileIssueId: issue.id }));
  assert.equal(first.snapshot?.data[0]?.statusId, '2');
  assert.ok(first.snapshot.cursor);
  const next = await run(input('issues', { cursor: first.snapshot.cursor }));
  assert.equal(next.snapshot?.truncated, false);
});
