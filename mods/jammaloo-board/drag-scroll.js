export const SCROLL_TICK = 40;
const EDGE = 96;
const MAX_STEP = 28;
const GESTURE_IDLE_MS = 160;
const GESTURE_SLOP = 2;

export class WheelScroll {
  // One owner for the viewport and all its lanes. Consuming even the events at
  // a scroll limit prevents GPUI from redirecting them to the other axis.
  scroll(e, cx, zoom, horizontal, vertical, now = Date.now()) {
    cx.stop_propagation();
    const phase = e.touch_phase;
    const shift = !!e.modifiers?.shift;
    let { x, y } = e.delta;
    if (phase === "cancelled") {
      this.axis = null;
      this.touching = false;
      this.x = this.y = 0;
      return;
    }
    if (shift) { x ||= y; y = 0; }
    if (e.delta_lines || shift !== this.shift || phase === "started" || (!this.touching && now - this.at > GESTURE_IDLE_MS)) {
      this.axis = null;
      this.x = this.y = 0;
    }
    this.shift = shift;
    this.at = now;
    if (phase === "started") this.touching = true;
    // Momentum may arrive as Moved after Ended; keep the axis until a new
    // Started or a pause on platforms that don't send full touch phases.
    if (phase === "ended") this.touching = false;
    if (!this.axis) {
      if (phase === "ended") return;
      this.x += x;
      this.y += y;
      x = this.x;
      y = this.y;
      const sideways = Math.abs(x) > Math.abs(y);
      // Ignore the entire vertical packet, including its sideways drift. A lane
      // that can scroll still owns vertical gestures when it's at either edge.
      if (!sideways && !vertical?.canScroll()) {
        this.x = this.y = 0;
        return;
      }
      if (Math.max(Math.abs(x), Math.abs(y)) < (e.delta_lines ? Number.EPSILON : GESTURE_SLOP)) return;
      this.axis = sideways ? "x" : "y";
    }
    if (this.axis === "x" ? x && horizontal?.(-x / zoom) : y && vertical?.step(-y / zoom)) cx.notify();
  }
}

export function edgeStep(at, size) {
  if (at < 0 || at > size || size <= 0) return 0;
  const edge = Math.min(EDGE, size * 0.4);
  const distance = Math.min(at, size - at);
  if (distance >= edge) return 0;
  return (at < size / 2 ? -1 : 1) * Math.ceil(MAX_STEP * (1 - distance / edge));
}

export class DragScroll {
  constructor(axis, handle) {
    this.axis = axis;
    this.extent = axis === "x" ? "width" : "height";
    this.handle = handle;
    this.anchor = 0;
  }

  // Attach before adding content. Herdr can reveal a child but can't set a pixel offset;
  // revealing a one-pixel absolute child keeps the native viewport and scrollbars.
  attach(el, marker) {
    this.pending = null;
    return el.relative().track_scroll(this.handle).child(marker.absolute().size(1)
      .left(this.axis === "x" ? this.anchor : 0).top(this.axis === "y" ? this.anchor : 0));
  }

  offset() { return this.handle.offset()[this.axis]; }
  size() { return this.handle.viewport_size()[this.extent]; }

  canScroll() {
    const size = this.size();
    return size > 1 && this.handle.content_size()[this.extent] > size;
  }

  step(delta) {
    if (!delta) return false;
    const size = this.size();
    if (size <= 1) return false;
    const offset = this.offset(), limit = this.handle.content_size()[this.extent] - size;
    // Several wheel packets can arrive before the anchor is laid out.
    const start = this.pending ?? offset;
    const next = Math.max(0, Math.min(limit, start + delta));
    if (Math.abs(next - start) < 0.01) return false;
    this.pending = next;
    this.anchor = next > offset ? next + size - 1 : next;
    this.handle.scroll_to_item(0);
    return true;
  }

  // The parent may extend above or below the scroller (header, padding).
  edge(at) {
    const size = this.size();
    return edgeStep(Math.max(0, Math.min(size, at)), size);
  }
}
