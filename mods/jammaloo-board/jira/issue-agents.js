import { prLinks } from "../cache.js";

// Use full Jira links: the same issue key can exist on more than one site.
const jiraLinks = /(https:\/\/(?:[\w.-]+|\[[a-f0-9:.]+\])(?::\d+)?\/browse\/[a-z][a-z0-9_]*-[1-9]\d*)(?=$|[\s/?#)\]}>"'`,.;:])/gi;

const urlOf = (link) => typeof link === "string" ? link : link?.u ?? "";

export function jiraReceiptUrl(task) {
  if (!task.id?.startsWith("jira-")) return null;
  // Older receipts put the launch URL in the notes and in the first agent's saved links.
  const url = task.jiraUrl ?? (task.notes ?? "").match(jiraLinks)?.[0]
    ?? task.agents?.flatMap((row) => (row.links ?? []).map(urlOf)).find((u) => /^https:\/\/[^/]+\/browse\/[a-z][a-z0-9_]*-[1-9]\d*$/i.test(u));
  return url?.toLowerCase() ?? null;
}

export function indexIssueAgents(board) {
  const issues = new Map();
  if (board?.schema !== 1 || !Array.isArray(board.tasks)) return issues;
  for (const task of board.tasks) {
    if (!Array.isArray(task?.agents) || !task.agents.length) continue;
    const taskUrls = new Set([...(task.notes ?? "").matchAll(jiraLinks)].map((match) => match[1].toLowerCase()));
    const receiptUrl = jiraReceiptUrl(task);
    if (receiptUrl) taskUrls.add(receiptUrl);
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
        for (const [, url] of urlOf(link).matchAll(jiraLinks)) {
          const key = url.toLowerCase();
          if (!taskUrls.has(key)) add(key);
        }
      }
    }
  }
  return issues;
}

export function agentsForIssues(issues, { live, terms, spaces, machines }) {
  const spaceNames = new Map(spaces.map((space) => [space.id, space.name]));
  const ready = new Set(machines.filter((machine) => machine.layout === "ready").map((machine) => machine.name));
  return (url, body = "") => {
    const entries = issues.get(url.toLowerCase());
    if (!entries) return [];
    const rows = new Map();
    for (const { taskId, row } of entries) {
      const address = row.address, previous = rows.get(address);
      const term = terms.get(address), owner = term?.labels?.["jammaloo.task"];
      // The saved address can now refer to another agent. Trust it only while it still belongs to this task.
      const agent = term?.state === "live" && owner === taskId ? live.get(address) : null;
      if (previous?.pane || !agent && previous) continue;
      const machine = address.includes("/") ? address.split("/", 1)[0] : null;
      rows.set(address, {
        address, machine, name: (agent?.title !== agent?.program?.name && agent?.title) || row.name || agent?.program?.name || address,
        program: agent?.program ?? (row.app ? { name: row.app } : null), pane: agent?.pane,
        space: agent?.space_name || spaceNames.get(row.space),
        status: agent?.status || (!term && machine && !ready.has(machine) ? "away" : "ended"),
        links: row.links,
      });
    }
    const attached = prLinks(body).filter((link) => /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/pull\/\d+$/.test(link));
    if (attached.length) {
      for (const row of rows.values()) {
        const links = [...(row.links ?? []).map((link) => typeof link === "string" ? { u: link, at: null } : link)];
        for (const u of attached) if (!links.some((link) => link.u === u)) links.push({ u, at: null });
        row.links = links;
      }
    }
    return [...rows.values()].sort((a, b) => Number(Boolean(b.pane)) - Number(Boolean(a.pane)));
  };
}
