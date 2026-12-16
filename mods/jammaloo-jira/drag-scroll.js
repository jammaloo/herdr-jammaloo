// Copied into both board mods because Herdr only resolves imports inside a mod.
export const SCROLL_TICK = 40;
const EDGE = 96;
const MAX_STEP = 28;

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
  // revealing a one-pixel absolute child keeps native wheel scrolling and scrollbars.
  attach(el, marker) {
    return el.relative().track_scroll(this.handle).child(marker.absolute().size(1)
      .left(this.axis === "x" ? this.anchor : 0).top(this.axis === "y" ? this.anchor : 0));
  }

  offset() { return this.handle.offset()[this.axis]; }
  size() { return this.handle.viewport_size()[this.extent]; }

  step(delta) {
    if (!delta) return false;
    const size = this.size();
    if (size <= 1) return false;
    const offset = this.offset(), limit = this.handle.content_size()[this.extent] - size;
    const next = Math.max(0, Math.min(limit, offset + delta));
    if (Math.abs(next - offset) < 0.01) return false;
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
