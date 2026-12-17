import assert from 'node:assert/strict';
import { test } from 'node:test';
import { combineLanes } from '../mods/jammaloo-board/jira/board-lanes.js';
import { handoffLaunch } from '../mods/jammaloo-board/jira/handoff.js';

const column = (id, name, ...items) => ({ id, name, items });
const status = (id, statusName, key) => ({ id, statusName, rows: [{ key }] });
const todo = status('todo:to do', 'To Do', 'APP-7');
const review = status('inProgress:in review', 'In Review', 'APP-8');
const local = [column('inbox', 'Inbox', 'another agent'), column('todo', 'To do', 'Write notes'), column('parked', 'Parked', 'Research')];

test('Jira order controls shared lanes; matching local cards keep their column, and unmatched ones remain available', () => {
  const lanes = combineLanes([review, todo], local);
  assert.deepEqual(lanes.map((lane) => [lane.statusName, lane.rows.map((r) => r.key), lane.local.items]), [
    ['Inbox', [], ['another agent']],
    ['In Review', ['APP-8'], []],
    ['To Do', ['APP-7'], ['Write notes']],
    ['Parked', [], ['Research']],
  ]);
  assert.equal(lanes[2].local.id, 'todo');
});

test('local tasks created in a Jira status stay on the Board when that status is absent or returns', () => {
  const [{ local: destination }] = combineLanes([review], []);
  const saved = column(destination.id, destination.name, 'Check logs');
  assert.deepEqual(combineLanes([], [saved]).map((lane) => lane.local.items), [['Check logs']]);
  const [lane] = combineLanes([review], [saved]);
  assert.equal(lane.local.id, destination.id);
  assert.deepEqual(lane.local.items, ['Check logs']);
  assert.deepEqual(lane.rows.map((r) => r.key), ['APP-8']);
});

test('Jira launches leave the merged Board for the terminal, but do not steal focus from other views', () => {
  const receipt = { ok: true, originId: 'one', terminalId: 't1', spaceId: 's1', tabId: 'tab1', source: { kind: 'jira', key: 'APP-8' } };
  const commands = (active) => {
    const ran = [];
    handoffLaunch({
      layout: () => ({ id: 'jammaloo-view', active }), shared: () => [], setShared: () => {},
      run: (command, args) => ran.push([command, args]),
    }, receipt, true);
    return ran;
  };
  assert.deepEqual(commands('board'), [
    ['jammaloo-board.jira-launches', undefined], ['layout.select', { stack: 'jammaloo-view', child: 'main' }],
    ['space.select', { id: 's1' }], ['tab.select', { id: 'tab1' }], ['pane.focus', { terminal: 't1' }],
  ]);
  assert.deepEqual(commands('agent-status'), [['jammaloo-board.jira-launches', undefined]]);
});
