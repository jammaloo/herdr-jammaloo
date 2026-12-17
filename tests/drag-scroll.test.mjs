import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DragScroll, WheelScroll, edgeStep } from '../mods/jammaloo-board/drag-scroll.js';

test('generous edge zones accelerate toward both edges without scrolling in the middle', () => {
  assert.ok(edgeStep(80, 480) < 0);
  assert.ok(edgeStep(400, 480) > 0);
  assert.ok(edgeStep(8, 480) < edgeStep(80, 480));
  assert.ok(edgeStep(472, 480) > edgeStep(400, 480));
  assert.ok(edgeStep(90, 150) === 0);
  assert.ok(edgeStep(95, 150) > 0);
  for (const [at, extent] of [[-1, 480], [240, 480], [481, 480], [50, 100], [0, 0]]) {
    assert.equal(edgeStep(at, extent), 0);
  }
});

test('scrolls forward and backward on either axis, clamping at content ends', () => {
  for (const axis of ['x', 'y']) {
    const extent = axis === 'x' ? 'width' : 'height';
    const size = 100;
    let offset = 0, content = 220, scroller;
    const handle = {
      offset: () => ({ [axis]: offset }),
      viewport_size: () => ({ [extent]: size }),
      content_size: () => ({ [extent]: content }),
      scroll_to_item: () => {
        // GPUI reveals the one-pixel child at the nearest edge of the viewport.
        if (scroller.anchor < offset) offset = scroller.anchor;
        else if (scroller.anchor + 1 > offset + size) offset = scroller.anchor + 1 - size;
      },
    };
    scroller = new DragScroll(axis, handle);
    assert.equal(scroller.step(scroller.edge(0)), false);
    assert.equal(scroller.step(15), true);
    assert.equal(offset, 15);
    assert.equal(scroller.step(200), true);
    assert.equal(offset, 120);
    assert.equal(scroller.step(scroller.edge(100)), false);
    assert.equal(scroller.step(-12), true);
    assert.equal(offset, 108);
    assert.equal(scroller.step(-200), true);
    assert.equal(offset, 0);
    content = 100;
    assert.equal(scroller.step(15), false);
  }
});

function gesture(height = 200, at = 0) {
  const wheel = new WheelScroll();
  const events = [];
  let stopped = 0;
  const cx = { stop_propagation: () => { stopped++; }, notify: () => {} };
  const move = (axis) => (delta) => { events.push([axis, delta]); return true; };
  const vertical = new DragScroll('y', {
    offset: () => ({ y: at }),
    viewport_size: () => ({ height: 100 }),
    content_size: () => ({ height }),
    scroll_to_item: () => { events.push(['y', vertical.pending - at]); at = vertical.pending; },
  });
  return { events, stopped: () => stopped, send(x, y, time, phase = 'moved', options = {}) {
    wheel.scroll({ delta: { x, y }, touch_phase: phase, ...options }, cx, 2, move('x'), vertical, time);
  } };
}

test('vertical and horizontal swipes ignore cross-axis drift, even when it grows at the end', () => {
  const g = gesture();
  g.send(-1, 0, 100, 'started'); // noise is smaller than the intent threshold
  g.send(0, -10, 110);
  g.send(-8, -2, 120); // still a vertical gesture
  g.send(-8, 0, 130, 'ended');
  g.send(-10, 0, 145); // inertia with only cross-axis movement
  g.send(-22, -4, 200, 'started');
  g.send(-2, -18, 210); // still horizontal
  assert.deepEqual(g.events, [['y', 5], ['y', 1], ['x', 11], ['x', 1]]);
  assert.equal(g.stopped(), 7);
});

test('phaseless swipes unlock after a pause; Shift+wheel scrolls sideways', () => {
  const g = gesture();
  g.send(0, -12, 0);
  g.send(-10, 0, 20);
  g.send(-10, -1, 220);
  g.send(0, -44, 240, 'moved', { modifiers: { shift: true }, delta_lines: { x: 0, y: -1 } });
  g.send(0, -28, 260, 'moved', { delta_lines: { x: 0, y: -1 } });
  assert.deepEqual(g.events, [['y', 6], ['x', 5], ['x', 22], ['y', 14]]);
});

test('a lane with no vertical overflow ignores vertical movement without locking the gesture', () => {
  const g = gesture(100);
  g.send(0, -20, 100, 'started');
  g.send(-3, -15, 115);
  assert.deepEqual(g.events, []);
  g.send(-10, -3, 130);
  g.send(-6, -20, 145);
  assert.deepEqual(g.events, [['x', 5], ['x', 3]]);
  assert.equal(g.stopped(), 4);
});

test('a scrollable lane at its top or bottom still locks vertical gestures', () => {
  for (const [offset, delta] of [[0, 20], [100, -20]]) {
    const g = gesture(200, offset);
    g.send(-3, delta, 100, 'started');
    g.send(-15, 0, 115);
    assert.deepEqual(g.events, []);
    g.send(-10, 0, 130, 'started');
    assert.deepEqual(g.events, [['x', 5]]);
  }
});

test('wheel packets before the next paint accumulate into one scroll position', () => {
  const scroll = new DragScroll('y', {
    offset: () => ({ y: 0 }),
    viewport_size: () => ({ height: 100 }),
    content_size: () => ({ height: 350 }),
    scroll_to_item: () => {}, // native handles apply the request on layout, not inline
  });
  for (const amount of [20, 30, -10]) assert.equal(scroll.step(amount), true);
  // GPUI reveals the marker near the bottom of the requested viewport.
  assert.equal(scroll.anchor - 100 + 1, 40);
});
