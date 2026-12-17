# Jammaloo

A Kanban board for your coding agents. Each task card holds the Claude Code,
Codex or other agents you started for it, with their live status (working,
done, needs you), a Claude prompt-cache countdown and the PR and Jira links
they printed; agents you start anywhere else wait in an Inbox. Drag tasks through
your own columns, launch an agent for a task (optionally in a new git
worktree) or resume an ended Claude or Codex conversation, here or on another
machine; every action also has a key. The board fills Herdr's work area in
place of your terminals. Choose Terminals, Board, or Agent Status at the top
right, or cycle through them with `cmd-shift-k`. Board can show Jira tickets
alongside local tasks.

![Jammaloo layout with the Jammaloo Board](preview.png)

Built on herdr-app 0.1.12 (a clone of `main` from 0.1.11).

## What you see

Jammaloo starts with Herdr's `main` layout and changes:

- **Terminals**, **Board**, and **Agent Status** tabs sit beside Changes. The
  current tab has a border and `selected` fill. Board carries a badge for
  agents that need you or are done and unseen.
- Agent Status shows **Needs you**, **Working**, **Done**, and **Idle** columns
  with live counts. Cards show the program, title, space, terminal address,
  and last status report age when available. This view includes live
  sub-agents of listed agents and is independent of the Jammaloo Board's tasks.
- The settings cog can hide any tab and turn off **Jira in Board** (on by
  default). Visibility persists and hidden tabs are skipped while cycling.
- The right sidebar contains only Changes. There is no Files button or panel.

## How it behaves

- Click a tab to show it. `cmd-shift-k` cycles through every visible view,
  in order: Terminals → Board → Agent Status, and wraps. Board takes the
  keyboard when shown; the tab strip holds it on Agent Status until an input
  takes focus. Terminals restores the focused pane.
- Going to an agent from the board (click, `1`–`9`, launch, resume) flips back
  and focuses that agent.
- Clicking a card in Agent Status or an agent in the Agents sidebar reveals
  Terminals and focuses that agent. A sub-agent without a pane opens in Peek.
- Jira in Board uses Mission Control's Jira Cloud profiles, per-space filters,
  and quick and configurable agent launches. Board columns with matching
  names share Jira's status lanes. Jira tickets and local cards have distinct
  styles; dragging a local card never writes to Jira. Acknowledged Jira
  launches are recorded on Board so their agents and PRs appear on the ticket.
- Changes starts hidden and remembers whether it was open in each space.
- Everything else is Herdr (main).

## Built from

- `layouts/jammaloo.json`: `layout.clone {name: "main", as: "jammaloo"}`, then
  the `main` block (inside `work-body`) wrapped in a `stack` `jammaloo-view`
  (`active: "main"`): child `main` (the tab block), `board` (`jammaloo-board`),
  `agent-status` (`agent-status`). The `tabs` block (42px) becomes a `row` `top`
  (42px, `resizable: false`): `jammaloo-tabs` (weight 1, `window_drag`) and
  `jammaloo-view-tabs` (280px, `window_drag`, `{ "mod": "jammaloo-board",
  "props": { "role": "view-tabs" } }`). The right-side Changes block remains available alongside these views.
- `keys.json`: `"global": { "cmd-shift-k": "jammaloo-board.toggle" }`.
  This is the only binding for the chord. A separate popup binding can take
  the keystroke before it reaches the always-visible Jammaloo view tabs.
- Mods: `jammaloo-board`, `agent-status`, `jammaloo-agents` (select an agent and
  reveal Terminals), `jammaloo-tabs` (Changes only), and Herdr's shipped mods.
  The Agents and Tabs clones are based on Herdr 0.1.18.
  The Board's Jira integration adapts Mission Control Jira at `594284673251bf085d2395b301868147de6e7ca3`.
  Keep the upstream notices and the adapter at the acknowledged launch
  boundary when updating it. The Board selector imports pending Jira launch
  receipts even if the Board tab hasn't been opened.

## Watch out

- The clone stops following updates to Herdr's `main`; when a new Herdr
  changes `main`, clone it again and redo the layout edits above.
- The Jammaloo Agents and Tabs clones do not receive updates to the shipped mods.
- `cmd-shift-k` is macOS; on Linux and Windows use `ctrl-shift-k`.
- A mod reload (or switching layouts) shows the terminals again.

## Done when

- The settings cog controls three tabs and **Jira in Board**. Hiding a tab
  skips it in cycling; at least one tab stays enabled. Turning off Jira leaves
  the local Board visible. Settings persist across app restarts.
  In Agent Status, clicking a card in any column reveals that agent's terminal.
- A quick or configured Jira launch opens its agent. The issue card shows
  the new agent without a duplicate local card while the Jira ticket is loaded.
- With the board visible, clicking the already selected agent in the sidebar
  reveals Terminals and gives that agent's pane the keyboard.
- Jammaloo has no Files button. Changes still opens and closes; other layouts
  keep their own panels.
- `herdr-app do mod.open --name jammaloo-board` still opens the standalone
  board. `cmd-shift-k` never opens it.
