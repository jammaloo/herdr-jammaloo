const nameKey = (name) => name.trim().toLowerCase();
const laneColumn = (lane) => `jira-status:${lane.id}`;

// Match existing Board columns once by name, or by Jira status ID for columns created here.
// Inbox and unmatched Board columns remain available; a Jira-only lane needs no disk entry
// until it receives a local task.
export function combineLanes(lanes, columns) {
  const byId = new Map(columns.map((col) => [col.id, col]));
  const byName = new Map();
  for (const col of columns) {
    const name = nameKey(col.name);
    if (col.id !== "inbox" && !col.id.startsWith("jira-status:") && !byName.has(name)) byName.set(name, col);
  }
  const mixed = [];
  const local = (col) => ({ id: `local:${col.id}`, statusName: col.name, rows: [], local: col });
  if (byId.has("inbox")) mixed.push(local(byId.get("inbox")));
  byId.delete("inbox");
  for (const lane of lanes) {
    const id = laneColumn(lane), name = nameKey(lane.statusName);
    const named = byName.get(name);
    const col = byId.get(id) ?? (named && byId.has(named.id) ? named : null)
      ?? { id, name: lane.statusName, items: [], virtual: true };
    byId.delete(col.id);
    mixed.push({ ...lane, local: col });
  }
  for (const col of byId.values()) mixed.push(local(col));
  return mixed;
}
