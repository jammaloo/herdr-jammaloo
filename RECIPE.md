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

Jammaloo starts with Herdr's `main` layout and adds:

- A **Board button** at the top bar's right end, beside Files and Changes
  and drawn like them (26px, 12px text, `muted` on `chrome`, `hover` on
  hover): a layers icon and "Board", or "Terminals" on `selected` while the
  board shows; a badge in the blocked color (15% fill) counting agents that
  need you or are done and unseen, then the Inbox count in `dim`.
- The work area (left of the Files / Changes panel) is a stack of two views:
  the active tab, as in main, and the Corral Board
  (`mods/corral-board/RECIPE.md`).

## How it behaves

- The Board button, or `cmd-shift-k`, flips between terminals and board. The board
  takes the keyboard when it shows; the focused terminal pane gets it back
  when it hides.
- Going to an agent from the board (click, `1`–`9`, launch, resume) flips back
  and focuses that agent.
- Clicking an agent in the Agents sidebar reveals Terminals and focuses the
  selected agent. A sub-agent without a pane still opens in Peek.
- Everything else is Herdr (main).

## Built from

- `layouts/jammaloo.json`: `layout.clone {name: "main", as: "jammaloo"}`, then
  the `main` block (inside `work-body`) wrapped in a `stack` `corral-view`
  (`active: "main"`): child `main` (the tab block, unchanged) and child
  `board` (`{ "mod": "corral-board" }`). The `tabs` block (42px) becomes a
  `row` `top` (42px, `resizable: false`): `tabs` (weight 1, `window_drag`)
  and `corral-toggle` (112px, `window_drag`, `{ "mod": "corral-board",
  "props": { "role": "pill" } }`).
- `keys.json`: `"layout:jammaloo": { "cmd-shift-k": "corral-board.toggle" }`
  (reaches the Board button's copy of the mod: Herdr sends `<mod>.<command>`
  only to copies on screen, and the board copy is hidden while terminals show) and `"global": { "cmd-shift-k":
  "mod.open:corral-board" }` (the board as a window in other layouts).
- Mods: `corral-board`, `jammaloo-agents` (a clone of the Herdr 0.1.18 Agents
  mod with the terminal view switch on agent clicks), and Herdr's shipped mods.

## Watch out

- The clone stops following updates to Herdr's `main`; when a new Herdr
  changes `main`, clone it again and redo the two edits above.
- `jammaloo-agents` does not receive updates to the shipped Agents mod.
- `cmd-shift-k` is macOS; on Linux and Windows use `ctrl-shift-k`.
- A mod reload (or switching layouts) shows the terminals again.

## Done when

- `layout.switch {name: "jammaloo"}` shows main plus the Board button; the button flips to
  the board and back; `cmd-shift-k` does the same, keyboard included.
- With the board visible, clicking the already selected agent in the sidebar
  reveals Terminals and gives that agent's pane the keyboard.
- In the `main` layout, `cmd-shift-k` opens the board as a window and closes
  it.
