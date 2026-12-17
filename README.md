# herdr-jammaloo

My setup for the [Herdr app](https://herdr.dev): a Kanban board where your
tasks hold the coding agents you start for them, packaged as a layout plus
small mods. Each mod works on its own.

Based on [Corral](https://github.com/martinkozle/herdr-corral) by [@martinkozle](https://github.com/martinkozle).
The Board's optional Jira integration is adapted from [Herdr Mission Control](https://github.com/CiprianSpiridon/herdr-mission-control)
([upstream source](https://github.com/CiprianSpiridon/herdr-mission-control/tree/594284673251bf085d2395b301868147de6e7ca3/mission-control-jira)).

![Jammaloo Board with demo tasks](preview.png)

- **Jammaloo Board** (`mods/jammaloo-board`): your own columns and tasks; each
  task holds its agents with their Herdr status, a Claude prompt-cache
  countdown and the PR and Jira links they printed; an Inbox of agents not on a task
  yet; drag and drop; launch an agent from a task (in a new git worktree by
  default) or resume an ended Claude or Codex one, here or on another
  machine; undo, redo and an archive view; keyboard-driven too (`?` on the board).
  Archiving stops agents whose Claude or Codex session can be resumed.
  Restore reopens those sessions in their original folders. If no resumable
  session can be saved, the terminal stays running and Board tells you why.
- **Jammaloo layout** (`layouts/jammaloo.json`): **Terminals**, **Board**,
  and **Agent Status**, plus a settings cog for showing and hiding tabs or
  enabling Jira inside Board. The Agents sidebar can mark idle agents unread
  and pin agents; clicking an agent returns to its terminal. `cmd-alt-1`
  through `cmd-alt-9` select agents in sidebar order. The right sidebar offers
  Changes, not Files.
- **Better Alerts** (`mods/better-alerts`): desktop alerts when an agent needs
  you or finishes while you’re elsewhere. Notifications include its question or
  reply excerpt; clicking opens the agent. macOS and Linux only.

Status: `0.1.40`. Agent Status sorts each agent by the newest available timestamp: last reported state change, or terminal start time if no state timestamp exists. Herdr exposes no terminal response timestamp, so these are status-age proxies. The layout is verified on herdr-app 0.1.20; it keeps using window mouse events introduced in 0.1.18.
Cross-machine Claude cache and resume are untested; cross-machine Codex resume works.

## Use the whole setup

Ask your agent in Herdr: "add the layout from github.com/jammaloo/herdr-jammaloo".
It copies `layouts/jammaloo.json` and the mods under `mods/`, merges
`keys.json` into yours, and switches to the `jammaloo` layout. `ctrl-shift-l` cycles
through installed layouts.
In Jammaloo, `cmd-shift-k` cycles through all visible tabs and wraps around.
When updating the keys, replace the old global binding and remove the earlier
`cmd-shift-k` entry under `layout:jammaloo`. Keep only the global cycle command.

### Jira (optional)

**Jira in Board** is on by default in the view strip's settings cog. In
**Board**, open **Set up** to add a Jira Cloud connection and bind a space's
repository to a project or JQL filter. Jira needs `node` (22 or newer) on
Herdr's PATH. Existing Mission Control Jira settings are reused.

Jira tickets and local tasks share a lane when their column names match.
Use **+ Task** or a lane's **+** to create a local task. Moving a local task
never updates Jira. The Inbox and unmatched local columns stay on the Board.
Switch off **Jira in Board** to return to the local-only view.

The Jira issue's agent button launches into the issue's space and opens the
agent in Terminals. The ticket shows its agents, their status and location,
and their pull requests underneath. Click a running agent to focus its
terminal. To link an existing local task, paste the Jira issue URL into its
notes. Launches don't add a duplicate card while the ticket is loaded.

Drag a ticket by its grip onto a highlighted column to change its status
in Jira. A faded ticket preview follows the pointer, and available statuses
with no tickets appear while you drag. This requires a Jira API connection
with transition permission. CLI and MCP connections are read-only. If a move
requires extra fields, open the issue in Jira.

While dragging, hold near an edge to scroll. Side edges
reveal more columns; the top and bottom scroll the column under the pointer
(or the stacked Jira list in a narrow window).

Drag a Jira column by its header to reorder the columns. Herdr remembers
the order; this doesn't change any Jira statuses.

Upgrading from `0.1.21`? Close the old board before installing. Move the
folder containing `board.json` and `backups/` to `~/.config/herdr-app/jammaloo/`
(don't overwrite an existing folder). Move each attached terminal's old board
task label to `jammaloo.task`, keeping its value. Remove the old board mod
after installing `jammaloo-board`.

## Take a piece

The Jammaloo Board also works without the layout:

- `jammaloo-board`: open it as a separate window with
  `herdr-app do mod.open --name jammaloo-board`.

If the files don't work on your Herdr version, have your agent rebuild from the
`RECIPE.md`. The recipes are the source of truth; the code is one build of them.

## What it touches

The board runs `herdr-app` and `hc` (to start agents, label their
terminals and read their screens for PR and Jira links), `git` (only for a new
worktree), `open`/`xdg-open` (a link you click), and `find`, `tail`, `ls`,
`rm`, `mkdir`, `ps`, `wc`, `grep`, `printenv` (here and on machines with
agents on the board). It reads Codex's `~/.codex/sessions/` too. It reads Claude Code's
`~/.claude/sessions/` and `~/.claude/projects/` (for the cache countdown and
resume) and keeps its data in `~/.config/herdr-app/jammaloo/` (`board.json`
plus its last 50 versions in `backups/`). Its only network use: if GitHub's
`gh` is installed and logged in, it asks GitHub (as you) every few minutes
whether the board's github.com PRs are open, draft, merged or closed.
The optional Jira mod reads Jira Cloud as your configured account and shares
Mission Control's local profile and launch storage in `mission-control/`.
It updates issue status only when you drop a ticket onto another status
using an API connection. It calls the local Herdr launcher and, if selected,
uses `git` and the configured setup scripts to create a worktree.

Undo (`u`) and redo (`U`) cover the board window's own changes since it opened. For
anything older, restore a file from `jammaloo/backups/` over `board.json` (or
ask your agent to); the board reloads by itself.

## Developing

Herdr's hot reload doesn't follow a symlinked mod folder, so edit here and run
`scripts/dev-sync.sh`: it copies `mods/*` into `~/.config/herdr-app/mods/` and
runs `herdr-app check`. Bump `BUILD` in `main.js` on every change; the board's
header shows which build is running. Render errors only show in the window, so
look at it (`herdr-app shot`).

## Later

- Focus: the picked agent's terminal beside the board (left or right, your
  choice), to answer it without flipping away. Optional.
- Add cache-warmth sorting and task names to the Agents sidebar.
- Resume for OpenCode; a cache countdown for Codex and OpenCode, if they ever
  state their cache lifetime.
