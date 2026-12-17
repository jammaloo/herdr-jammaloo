import assert from 'node:assert/strict';
import { test } from 'node:test';
import { laneDrop, moveLane, orderLanes } from '../mods/jammaloo-board/jira/lane-order.js';

const lanes = ['todo', 'review', 'done'].map((id) => ({ id }));
const ids = (list) => list.map(({ id }) => id);
const sizes = new Map([
  ['todo', { width: 220, height: 100 }],
  ['review', { width: 300, height: 260 }],
  ['done', { width: 220, height: 120 }],
]);

test('uses measured column halves, gaps, and scroll offsets to place the column', () => {
  assert.equal(laneDrop(lanes, sizes, 'width', 226, 12, 'review'), null); // the gap just before Review
  const afterReview = laneDrop(lanes, sizes, 'width', 320 + 100, 12, 'todo');
  assert.deepEqual(afterReview, { id: 'review', after: true });
  assert.deepEqual(moveLane([], ids(lanes), 'todo', afterReview), ['review', 'todo', 'done']);
  const beforeTodo = laneDrop(lanes, sizes, 'width', 20, 12, 'done');
  assert.deepEqual(moveLane([], ids(lanes), 'done', beforeTodo), ['done', 'todo', 'review']);
  const afterDone = laneDrop(lanes, sizes, 'width', 780, 12, 'todo');
  assert.deepEqual(moveLane([], ids(lanes), 'todo', afterDone), ['review', 'done', 'todo']);
});

test('stacked lanes use heights rather than widths, including uneven columns', () => {
  assert.equal(laneDrop(lanes, sizes, 'height', 230, 16, 'todo'), null);
  const target = laneDrop(lanes, sizes, 'height', 115 + 145, 16, 'todo');
  assert.deepEqual(target, { id: 'review', after: true });
  assert.deepEqual(moveLane([], ids(lanes), 'todo', target), ['review', 'todo', 'done']);
});

test('a saved order survives a filter, and new statuses append in their default order', () => {
  const saved = ['todo', 'waiting', 'review', 'done'];
  const visible = lanes.filter(({ id }) => id !== 'review');
  const next = moveLane(saved, ids(lanes), 'done', { id: 'todo', after: false });
  const restored = JSON.parse(JSON.stringify(next));
  assert.deepEqual(ids(orderLanes(visible, restored)), ['done', 'todo']);
  assert.deepEqual(ids(orderLanes([...lanes, { id: 'waiting' }, { id: 'new' }, { id: 'closed' }], restored)),
    ['done', 'todo', 'waiting', 'review', 'new', 'closed']);
});
