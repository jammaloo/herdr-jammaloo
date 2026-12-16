// Use full Jira links: the same issue key can exist on more than one site.
const jiraLinks = /(https:\/\/(?:[\w.-]+|\[[a-f0-9:.]+\])(?::\d+)?\/browse\/[a-z][a-z0-9_]*-[1-9]\d*)(?=$|[\s/?#)\]}>"'`,.;:])/gi;

export function indexIssueAgents(board) {
  const issues = new Map();
  if (board?.schema !== 1 || !Array.isArray(board.tasks)) return issues;
  for (const task of board.tasks) {
    if (!Array.isArray(task?.agents) || !task.agents.length) continue;
    const taskUrls = [...(task.notes ?? "").matchAll(jiraLinks)].map((match) => match[1].toLowerCase());
    for (const row of task.agents) {
      if (!row?.address) continue;
      const entry = { taskId: task.id, row };
      const add = (url) => {
        const entries = issues.get(url);
        if (entries) entries.push(entry);
        else issues.set(url, [entry]);
      };
      // A link on the task describes the whole task; a link on a row describes only that agent.
      for (const url of taskUrls) add(url);
      for (const link of row.links ?? []) {
        for (const [, url] of (typeof link === "string" ? link : link?.u ?? "").matchAll(jiraLinks)) {
          const key = url.toLowerCase();
          if (!taskUrls.includes(key)) add(key);
        }
      }
    }
  }
  return issues;
}

export function agentsForIssues(issues, { agents, terminals, spaces, machines }) {
  const live = new Map(agents.map((agent) => [agent.address, agent]));
  const terms = new Map(terminals.map((term) => [term.address, term]));
  const spaceNames = new Map(spaces.map((space) => [space.id, space.name]));
  const ready = new Set(machines.filter((machine) => machine.layout === "ready").map((machine) => machine.name));
  return (url) => {
    const entries = issues.get(url.toLowerCase());
    if (!entries) return [];
    const rows = new Map();
    for (const { taskId, row } of entries) {
      const address = row.address, previous = rows.get(address);
      if (previous?.pane) continue;
      const term = terms.get(address), owner = term?.labels?.["jammaloo.task"];
      // The saved address can now refer to another agent. Trust it only while it still belongs to this task.
      const agent = term?.state === "live" && owner === taskId ? live.get(address) : null;
      if (!agent && previous) continue;
      const machine = address.includes("/") ? address.split("/", 1)[0] : null;
      rows.set(address, {
        address, machine, name: (agent?.title !== agent?.program?.name && agent?.title) || row.name || agent?.program?.name || address,
        program: agent?.program ?? (row.app ? { name: row.app } : null), pane: agent?.pane,
        space: agent?.space_name || spaceNames.get(row.space),
        status: agent?.status || (!term && machine && !ready.has(machine) ? "away" : "ended"),
      });
    }
    return [...rows.values()].sort((a, b) => Number(Boolean(b.pane)) - Number(Boolean(a.pane)));
  };
}
