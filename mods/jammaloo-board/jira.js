import { checking, hc, notify, setShared, shared, terminals } from "herdr";
import { Store, newId } from "./store.js";

const QUEUE = "jammaloo.jiraLaunches";
const TASK_LABEL = "jammaloo.task";

/** @typedef {{ id: string, terminal: string, space: string, key: string, title: string, url: string, folder: string }} Launch */

/** @param {unknown} value @param {number} max @returns {value is string} */
function text(value, max) {
  return typeof value === "string" && value.length <= max && !!value.trim() && !/[\x00-\x1f\x7f]/.test(value);
}

/** @param {unknown} value @returns {value is Launch} */
function isLaunch(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const { id, terminal, space, key, title, url, folder } = /** @type {Record<string, unknown>} */ (value);
  return text(id, 256) && /^[\w-]+$/.test(id)
    && text(terminal, 256) && /^(?:[^/]+\/)?t[0-9a-z]+$/.test(terminal)
    && text(space, 256) && text(title, 512)
    && text(key, 200) && /^[A-Za-z][A-Za-z0-9_]*-[1-9][0-9]*$/.test(key)
    && text(url, 2048) && /^https:\/\/(?:[A-Za-z0-9.-]+|\[[0-9A-Fa-f:.]+\])(?::\d{1,5})?$/.test(url.slice(0, -(`/browse/${key}`.length)))
    && url.endsWith(`/browse/${key}`)
    && text(folder, Infinity) && /^(?:[A-Za-z]:)?\//.test(folder);
}

/** @returns {unknown[]} */
function pending() {
  const value = shared(QUEUE);
  if (value == null) return [];
  if (!Array.isArray(value)) throw new Error(`Shared ${QUEUE} must be an array.`);
  return value;
}

/** @param {Store} store */
function checkStore(store) {
  if (store.error) throw new Error(store.error);
  if (store.readOnly) throw new Error("Board is read-only. Update Jammaloo Board to read this board.json.");
}

/** @param {Store['board']} board @param {string} taskId @param {string} address */
function attachedElsewhere(board, taskId, address) {
  const other = (/** @type {any} */ task) => task.id !== taskId && task.agents.some((/** @type {any} */ row) => row.address === address);
  return board.tasks.some(other) || board.archive.some(other);
}

/** @param {Launch} launch */
async function importLaunch(launch) {
  // The task id is also the receipt for this origin, including when the card is archived.
  const id = `jira-${launch.id}`;
  const store = new Store();
  const task = () => store.board.tasks.find((/** @type {any} */ t) => t.id === id);
  const archived = () => store.board.archive.some((/** @type {any} */ t) => t.id === id);
  const canLabel = () => !archived() && task()?.agents.some((/** @type {any} */ r) => r.address === launch.terminal)
    && !attachedElsewhere(store.board, id, launch.terminal);

  await store.load();
  checkStore(store);
  if (archived()) return;
  if (!task()) {
    const now = Date.now();
    const terminal = terminals().find((t) => t.address === launch.terminal);
    const owner = terminal?.labels?.[TASK_LABEL];
    const title = `${launch.key}: ${launch.title}`;
    const row = {
      address: launch.terminal, app: terminal?.report?.app ?? null,
      name: terminal?.title || terminal?.program?.name || title,
      space: launch.space, started: terminal?.created_ms ?? now, cwd: launch.folder,
      links: [{ u: launch.url, at: now }],
    };
    await store.change((b) => {
      if (b.tasks.some((/** @type {any} */ t) => t.id === id) || b.archive.some((/** @type {any} */ t) => t.id === id)) return;
      let column = b.columns.find((c) => c.name.trim().toLowerCase() === "in progress");
      if (!column) {
        column = { id: newId("c"), name: "In progress" };
        b.columns.push(column);
      }
      const alreadyAttached = (owner && owner !== id) || attachedElsewhere(b, id, launch.terminal);
      b.tasks.push({ id, title, notes: launch.url, jiraUrl: launch.url, column: column.id, space: launch.space,
        created: now, updated: now, agents: alreadyAttached ? [] : [row] });
    }, { auto: true });
    checkStore(store);
    if (!task() && !archived()) throw new Error("Couldn't save the Jira task to board.json.");
  }
  // A retry never recreates a removed row or rebinds an agent on a different card.
  if (!canLabel()) return;

  // Read current labels from core rather than relying on the possibly lagging terminal snapshot.
  const lookup = await hc(["get", launch.terminal, "--json"]);
  await store.load();
  checkStore(store);
  if (!canLabel()) return; // the user may have moved or archived the row during the lookup
  if (lookup.code !== 0) throw new Error(`Couldn't inspect terminal ${launch.terminal}: ${lookup.stderr.trim() || `hc exited ${lookup.code}`}.`);
  const terminal = JSON.parse(lookup.stdout);
  const split = launch.terminal.lastIndexOf("/") + 1;
  const prefix = launch.terminal.slice(0, split);
  const local = launch.terminal.slice(split);
  const space = terminal?.labels?.["herdr.space"];
  if ((terminal?.address !== local && terminal?.address !== launch.terminal)
    || (space !== launch.space && prefix + space !== launch.space)) {
    throw new Error(`Terminal ${launch.terminal} doesn't match the captured Jira launch space.`);
  }
  if (terminal.labels?.[TASK_LABEL]) return; // already labelled for this card, or belongs to another one
  if (terminal.state !== "live") throw new Error(`Terminal ${launch.terminal} is not live.`);

  const result = await hc(["label", launch.terminal, `${TASK_LABEL}=${id}`]);
  if (result.code !== 0) throw new Error(`Couldn't label terminal ${launch.terminal}: ${result.stderr.trim() || `hc exited ${result.code}`}.`);
}

export class JiraLaunchQueue {
  running = false;

  async drain() {
    if (this.running || checking()) return;
    this.running = true;
    const attempted = new Set();
    try {
      for (;;) {
        let any = false;
        for (const record of pending()) {
          const stamp = JSON.stringify(record);
          if (attempted.has(stamp)) continue;
          attempted.add(stamp);
          any = true;
          if (!isLaunch(record)) {
            notify({ title: "Invalid Jira Board handoff", body: `Correct the malformed launch record in shared ${QUEUE}; it was not removed.`, level: "error" });
            continue;
          }
          try {
            await importLaunch(record);
            // Re-read before acknowledging so launches appended while saving/labeling survive.
            const latest = pending();
            const remaining = latest.filter((/** @type {any} */ r) => r?.id !== record.id);
            if (remaining.length !== latest.length) setShared(QUEUE, remaining);
          } catch (error) {
            notify({ title: `Jira Board handoff pending: ${record.key}`, level: "error",
              body: `${error instanceof Error ? error.message : String(error)} Fix the issue and restart Herdr to retry the Board handoff.` });
          }
        }
        // Also catch arrivals whose wake-up ran during this drain. Failed records wait for the next one.
        if (!any) return;
      }
    } catch (error) {
      notify({ title: "Couldn't read Jira Board handoffs", body: String(error), level: "error" });
    } finally {
      this.running = false;
    }
  }
}
