export function orderLanes(lanes, order) {
  if (!order.length) return lanes;
  const remaining = new Map(lanes.map((lane) => [lane.id, lane]));
  const ordered = [];
  for (const id of order) {
    if (!remaining.has(id)) continue;
    ordered.push(remaining.get(id));
    remaining.delete(id);
  }
  for (const lane of remaining.values()) ordered.push(lane);
  return ordered;
}

// Measured positions are in content coordinates, including the native scroll offset.
export function laneDrop(lanes, metrics, extent, at, gap, source) {
  const from = lanes.findIndex((lane) => lane.id === source);
  if (from < 0) return null;
  for (let i = 0; i < lanes.length; i++) {
    const size = metrics.get(lanes[i].id)?.[extent];
    if (!size) return null;
    if (at < size + gap || i === lanes.length - 1) {
      const after = at >= size / 2;
      const slot = i + Number(after);
      return slot === from || slot === from + 1 ? null : { id: lanes[i].id, after };
    }
    at -= size + gap;
  }
  return null;
}

export function moveLane(order, available, source, target) {
  // Keep statuses hidden by filters, missing from this scope, or absent for now.
  const known = new Set(order);
  for (const id of available) known.add(id);
  const next = [...known];
  const from = next.indexOf(source), at = next.indexOf(target.id);
  if (from < 0 || at < 0 || from === at) return order;
  next.splice(from, 1);
  next.splice(at + Number(target.after) - Number(from < at), 0, source);
  return next;
}
