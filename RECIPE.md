# Jammaloo

A Kanban board for your coding agents. Each task card holds the Claude Code,
Codex or other agents you started for it, with their live status (working,
done, needs you), a Claude prompt-cache countdown and the PR and Jira links
they printed; agents you start anywhere else wait in an Inbox. Drag tasks through
your own columns, launch an agent for a task (optionally in a new git
worktree) or resume an ended Claude or Codex conversation, here or on another
machine; every action also has a key. The board fills Herdr's work area in
place of your terminals. Choose Terminals, Board, Agent Status, or the
optional Jira view at the top right, or cycle through them with `cmd-shift-k`.

![Jammaloo layout with the Jammaloo Board](preview.png)

Built on herdr-app 0.1.12 (a clone of `main` from 0.1.11).

## What you see

Jammaloo starts with Herdr's `main` layout and changes:

- **Terminals**, **Board**, **Agent Status**, and **Jira** tabs sit beside
  Changes. The settings cog opens per-tab visibility controls; Jira is on by
  default. The current tab has a border and `selected` fill. Board carries a
  badge for agents that need you or are done and unseen.
- Agent Status shows **Needs you**, **Working**, **Done**, and **Idle** columns
  with live counts. Cards show the program, title, space, terminal address,
  and last status report age when available. This view includes live
  sub-agents of listed agents and is independent of the Jammaloo Board's tasks.
- The settings cog opens layout settings, where any view can be hidden or
  shown. Jira starts shown. Visibility persists and hidden tabs are skipped
  while cycling.
- The right sidebar contains only Changes. There is no Files button or panel.

## How it behaves

- Click a tab to show it. `cmd-shift-k` cycles through every visible view,
  in order: Terminals → Board → Agent Status → Jira (unless hidden), and wraps.
  Board takes the keyboard when shown; the tab strip holds it on Agent Status
  or Jira until an input takes focus. Terminals restores the focused pane.
- Going to an agent from the board (click, `1`–`9`, launch, resume) flips back
  and focuses that agent.
- Clicking a card in Agent Status or an agent in the Agents sidebar reveals
  Terminals and focuses that agent. A sub-agent without a pane opens in Peek.
- Jira uses Mission Control's Jira Cloud profiles, per-space filters, issue
  view, and quick and configurable agent launches. Only an acknowledged
  launch adds a Board card with the issue key, link, and new agent under
  **In progress**. Reopening the same launch does not create another card or
  change its column.
- Changes starts hidden and remembers whether it was open in each space.
- Everything else is Herdr (main).

## Built from

- `layouts/jammaloo.json`: `layout.clone {name: "main", as: "jammaloo"}`, then
  the `main` block (inside `work-body`) wrapped in a `stack` `jammaloo-view`
  (`active: "main"`): child `main` (the tab block), `board` (`jammaloo-board`),
  `agent-status` (`agent-status`), and `jira` (`jammaloo-jira`, with
  `{ "jammalooView": true }`). The `tabs` block (42px) becomes a `row` `top`
  (42px, `resizable: false`): `jammaloo-tabs` (weight 1, `window_drag`) and
  `jammaloo-view-tabs` (356px, `window_drag`, `{ "mod": "jammaloo-board",
  "props": { "role": "view-tabs" } }`). The right-side Changes block remains available alongside these views.
- `keys.json`: `"global": { "cmd-shift-k": "jammaloo-board.toggle" }`.
  This is the only binding for the chord. A separate popup binding can take
  the keystroke before it reaches the always-visible Jammaloo view tabs.
- Mods: `jammaloo-board`, `agent-status`, `jammaloo-agents` (select an agent and
  reveal Terminals), `jammaloo-tabs` (Changes only), `jammaloo-jira`, and
  Herdr's shipped mods.
  The Agents and Tabs clones are based on Herdr 0.1.18.
  The Jira mod adapts Mission Control Jira at `594284673251bf085d2395b301868147de6e7ca3`.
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

- The settings cog opens controls for all four views; Jira is visible by
  default. Hiding a view removes its tab and skips it in cycling; settings
  persist across app restarts. At least one view stays enabled.
  In Agent Status, clicking a card in any column reveals that agent's terminal.
- A quick or configured Jira launch opens its agent and adds one **In
  progress** card with the issue link. Reopening it after moving the card
  leaves the card where it is.
- With the board visible, clicking the already selected agent in the sidebar
  reveals Terminals and gives that agent's pane the keyboard.
- Jammaloo has no Files button. Changes still opens and closes; other layouts
  keep their own panels.
- `herdr-app do mod.open --name jammaloo-board` still opens the standalone
  board. `cmd-shift-k` never opens it.
