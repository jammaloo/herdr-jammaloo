export const machineOf = (address) => address.includes("/") ? address.split("/", 1)[0] : null;
const ownerOf = (term) => term.labels?.["jammaloo.task"];

export function resumeArgs({ app, session }) {
  if (!session || session.startsWith("-")) return null;
  if (app === "codex") return ["codex", "resume", session];
  if (app === "claude-code") return ["claude", "--resume", session];
  return null;
}

// Apply to old snapshots too: Undo needs the saved session, and Redo needs the new terminal address.
export function rememberParked(board, plans) {
  for (const { taskId, row } of plans) {
    const archived = board.archive.find((t) => t.id === taskId);
    const task = archived ?? board.tasks.find((t) => t.id === taskId);
    if (!task) continue;
    const entry = task.agents.find((a) => a.address === row.address);
    const data = archived ? { ...row, parked: true } : row;
    if (entry) Object.assign(entry, data);
    else task.agents.push({ ...data });
  }
}

export function rememberResume(board, taskId, old, current) {
  const task = board.tasks.find((t) => t.id === taskId) ?? board.archive.find((t) => t.id === taskId);
  const entry = task?.agents.find((a) => a.address === old.address && a.session === old.session);
  if (entry) Object.assign(entry, current);
}

// Only explicit Board actions drive this transition. Watching a file or displaying an old archive
// must never stop or start programs. Stop only assignments whose resume details have been saved.
export async function reconcileArchive({ from, to }, io) {
  const wasActive = new Set(from.tasks.map((t) => t.id));
  const shelved = new Map(to.archive.filter((t) => wasActive.has(t.id)).map((t) => [t.id, t]));
  const nowActive = new Set(to.tasks.map((t) => t.id));
  const restored = from.archive.filter((t) => nowActive.has(t.id));
  const problems = [];
  if (shelved.size) {
    const { terminals, ready } = io.world();
    const candidates = new Map();
    for (const term of terminals) {
      if (term.state === "live" && shelved.has(ownerOf(term))) candidates.set(term.address, term.title || term.address);
    }
    for (const task of shelved.values()) for (const row of task.agents) {
      const machine = machineOf(row.address);
      if (machine && !ready.has(machine)) {
        problems.push(`${row.name}: ${machine} is offline`);
        candidates.delete(row.address);
      } else candidates.set(row.address, row.name);
    }
    // Labels in the UI snapshot can lag after reopening a terminal, especially on immediate Redo.
    const checked = await Promise.all([...candidates].map(async ([address, name]) => {
      try { return await io.inspect(address); }
      catch (e) { problems.push(`${name}: ${e.message}`); return null; }
    }));
    const live = checked.filter((term) => term?.state === "live" && shelved.has(ownerOf(term)));
    if (live.length) {
      await io.refresh(live, terminals, ready);
      const plans = [];
      for (const term of live) {
        const taskId = ownerOf(term), task = shelved.get(taskId);
        const old = task.agents.find((a) => a.address === term.address);
        const name = old?.name || term.title || term.program?.name || term.address;
        const session = io.session(term, old);
        if (!session || !resumeArgs(session) || !session.cwd) {
          problems.push(`${name}: left running (no resumable session in its original folder)`);
          continue;
        }
        plans.push({ taskId, term, row: {
          address: term.address, name, space: term.labels?.["herdr.space"] ?? old?.space ?? task.space,
          started: old?.started ?? term.created_ms, app: session.app, session: session.session, cwd: session.cwd,
        } });
      }
      if (plans.length) {
        const saved = await io.save((b) => rememberParked(b, plans));
        for (const plan of plans) {
          const task = saved?.to.archive.find((t) => t.id === plan.taskId);
          const row = task?.agents.find((r) => r.address === plan.row.address && r.session === plan.row.session && r.parked);
          if (!row) { problems.push(`${plan.row.name}: left running (session was not saved)`); continue; }
          try { await io.stop(plan); }
          catch (e) { problems.push(`${row.name}: ${e.message}`); }
        }
      }
    }
  }
  const reopened = new Set();
  for (const task of restored) for (const row of task.agents) {
    if (!row.parked) continue;
    const key = JSON.stringify([machineOf(row.address), row.app, row.session]);
    if (reopened.has(key)) continue;
    try { await io.resume(task.id, row); reopened.add(key); }
    catch (e) { problems.push(`${row.name}: ${e.message}`); }
  }
  return problems;
}
