const queueKey = "jammaloo.jiraLaunches";
const viewStack = "jammaloo-view";

function findStack(node) {
  if (node?.id === viewStack) return node;
  for (const child of node?.children ?? []) {
    const stack = findStack(child);
    if (stack) return stack;
  }
}

export function handoffLaunch(io, result, fromJammalooView) {
  if (!result.ok) return;
  const { originId, terminalId, spaceId, tabId, source, folder } = result;
  const stack = findStack(io.layout());
  if (source?.kind === "jira") {
    const saved = io.shared(queueKey);
    const pending = Array.isArray(saved) ? saved : [];
    if (!pending.some((item) => item?.id === originId)) {
      const { key, title, url } = source;
      io.setShared(queueKey, [...pending, { id: originId, terminal: terminalId, space: spaceId, key, title, url, folder }]);
    }
    if (stack) io.run("jammaloo-board.jira-launches");
  }

  // An embedded launch must not steal focus after the user leaves the Board.
  if (fromJammalooView) {
    if (stack?.active !== "board") return;
    io.run("layout.select", { stack: viewStack, child: "main" });
  }
  io.run("space.select", { id: spaceId });
  io.run("tab.select", { id: tabId });
  io.run("pane.focus", { terminal: terminalId });
}
