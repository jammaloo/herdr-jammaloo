import assert from 'node:assert/strict';
import { test } from 'node:test';
import { reconcileArchive, rememberResume, resumeArgs } from '../mods/jammaloo-board/archive.js';

const board = (tasks = [], archive = []) => ({ tasks, archive });
const task = (...agents) => ({ id: 'task', agents });
const terminal = (address, owner = 'task') => ({ address, state: 'live', labels: { 'jammaloo.task': owner } });
const agent = (address, session, fields = {}) => ({ address, name: address, app: 'codex', cwd: '/repo/worktree', session, ...fields });

function fixture(to, terminals = [], { refuseSave = false } = {}) {
  let saved = structuredClone(to);
  const stopped = [], resumed = [];
  return {
    stopped, resumed,
    io: {
      world: () => ({ terminals: terminals.filter((t) => t.address !== 't10'), ready: new Set() }),
      inspect: async (address) => terminals.find((t) => t.address === address),
      refresh: () => {},
      session: (_term, row) => row,
      save: async (apply) => {
        if (refuseSave) return;
        apply(saved);
        return { to: saved };
      },
      stop: async ({ term, row }) => {
        assert.equal(saved.archive[0].agents.find((a) => a.address === term.address && a.parked)?.session, row.session);
        stopped.push(term.address);
      },
      resume: async (taskId, row) => resumed.push([taskId, row.address, resumeArgs(row), row.cwd]),
    },
    saved: () => saved,
  };
}

test('archive stops an owned terminal only after its exact resume details have been saved', async () => {
  const item = task(agent('t1', 'saved-session'), agent('t2', null), agent('t3', 'someone-elses-session'), agent('remote/t4', 'offline-session'));
  const from = board([item]), to = board([], [item]);
  const f = fixture(to, [terminal('t1'), terminal('t2'), terminal('t3', 'other-task')]);
  assert.deepEqual(await reconcileArchive({ from, to }, f.io), [
    'remote/t4: remote is offline', 't2: left running (no resumable session in its original folder)',
  ]);
  assert.deepEqual(f.stopped, ['t1']);
  const refused = fixture(to, [terminal('t1')], { refuseSave: true });
  assert.ok((await reconcileArchive({ from, to }, refused.io)).some((problem) => problem.includes('session was not saved')));
  assert.deepEqual(refused.stopped, []);
});

test('restore reopens only parked sessions; undo and redo can follow the replacement terminal', async () => {
  const item = task(agent('t1', 'exact-id', { parked: true }), agent('t2', 'unrelated-history'));
  const from = board([], [item]), to = board([structuredClone(item)]);
  const f = fixture(to);
  assert.deepEqual(await reconcileArchive({ from, to }, f.io), []);
  assert.deepEqual(f.resumed, [['task', 't1', ['codex', 'resume', 'exact-id'], '/repo/worktree']]);
  const original = { ...item.agents[0] };
  for (const snapshot of [from, to]) rememberResume(snapshot, 'task', original, { address: 't10' });
  assert.equal(to.tasks[0].agents[0].address, 't10');
  const replay = fixture(from, [terminal('t10')]);
  await reconcileArchive({ from: to, to: from }, replay.io);
  assert.deepEqual(replay.stopped, ['t10']);
  assert.deepEqual(resumeArgs({ app: 'claude-code', session: 'claude-id' }), ['claude', '--resume', 'claude-id']);
  assert.equal(resumeArgs({ app: 'opencode', session: 'unsupported' }), null);
});
