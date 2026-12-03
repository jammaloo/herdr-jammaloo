# Jammaloo

A Kanban board for your coding agents. Each task card holds the Claude Code,
Codex or other agents you started for it, with their live status (working,
done, needs you), a Claude prompt-cache countdown and the PR and Jira links
they printed; agents you start anywhere else wait in an Inbox. Drag tasks through
your own columns, launch an agent for a task (optionally in a new git
worktree) or resume an ended Claude or Codex conversation, here or on another
machine; every action also has a key. The board fills Herdr's work area in
place of your terminals, and `cmd-shift-k` (or the Board button in the top
bar) flips between the two.

![Jammaloo layout with the Corral Board](preview.png)

Built on herdr-app 0.1.12 (a clone of `main` from 0.1.11).

## What you see

Jammaloo starts with Herdr's `main` layout and changes:

- A **Board button** at the top bar's right end, beside Changes
  and drawn like it (26px, 12px text, `muted` on `chrome`, `hover` on
  hover): a layers icon and "Board", or "Terminals" on `selected` while the
  board shows; a badge in the blocked color (15% fill) counting agents that
  need you or are done and unseen, then the Inbox count in `dim`.
- The work area is a stack of two views:
  the active tab, as in main, and the Corral Board
  (`mods/corral-board/RECIPE.md`).
- The right sidebar contains only Changes. There is no Files button or panel.

## How it behaves

- The Board button, or `cmd-shift-k`, flips between terminals and board. The board
  takes the keyboard when it shows; the focused terminal pane gets it back
  when it hides.
- Going to an agent from the board (click, `1`–`9`, launch, resume) flips back
  and focuses that agent.
- Clicking an agent in the Agents sidebar reveals Terminals and focuses the
  selected agent. A sub-agent without a pane still opens in Peek.
- Changes starts hidden and remembers whether it was open in each space.
- Everything else is Herdr (main).

## Built from

- `layouts/jammaloo.json`: `layout.clone {name: "main", as: "jammaloo"}`, then
  the `main` block (inside `work-body`) wrapped in a `stack` `corral-view`
  (`active: "main"`): child `main` (the tab block, unchanged) and child
  `board` (`{ "mod": "corral-board" }`). The `tabs` block (42px) becomes a
  `row` `top` (42px, `resizable: false`): `jammaloo-tabs` (weight 1, `window_drag`)
  and `corral-toggle` (112px, `window_drag`, `{ "mod": "corral-board",
  "props": { "role": "pill" } }`).
  The Files / Changes stack is replaced by a hidden `changes-panel` block.
- `keys.json`: `"layout:jammaloo": { "cmd-shift-k": "corral-board.toggle" }`
  (reaches the Board button's copy of the mod: Herdr sends `<mod>.<command>`
  only to copies on screen, and the board copy is hidden while terminals show) and `"global": { "cmd-shift-k":
  "mod.open:corral-board" }` (the board as a window in other layouts).
- Mods: `corral-board`, `jammaloo-agents` (select an agent and reveal Terminals),
  `jammaloo-tabs` (Changes only), and Herdr's shipped mods. The first-party
  clones are based on Herdr 0.1.18.

## Watch out

- The clone stops following updates to Herdr's `main`; when a new Herdr
  changes `main`, clone it again and redo the layout edits above.
- The Jammaloo Agents and Tabs clones do not receive updates to the shipped mods.
- `cmd-shift-k` is macOS; on Linux and Windows use `ctrl-shift-k`.
- A mod reload (or switching layouts) shows the terminals again.

## Done when

- `layout.switch {name: "jammaloo"}` shows main plus the Board button; the button flips to
  the board and back; `cmd-shift-k` does the same, keyboard included.
- With the board visible, clicking the already selected agent in the sidebar
  reveals Terminals and gives that agent's pane the keyboard.
- Jammaloo has no Files button. Changes still opens and closes; other layouts
  keep their own panels.
- In the `main` layout, `cmd-shift-k` opens the board as a window and closes
  it.
