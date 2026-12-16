import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as board from '../mods/jammaloo-board/drag-scroll.js';
import * as jira from '../mods/jammaloo-jira/drag-scroll.js';

for (const [view, { DragScroll, edgeStep }] of Object.entries({ board, jira })) {
  test(`${view}: generous edge zones accelerate toward both edges without scrolling in the middle`, () => {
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

  test(`${view}: scrolls forward and backward on either axis, clamping at content ends`, () => {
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
}
