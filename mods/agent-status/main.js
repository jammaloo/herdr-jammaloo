import { View, div, image, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { agents, terminals, theme, run, shared } from "herdr";

const LANES = [["blocked", "Needs you"], ["working", "Working"], ["done", "Done"], ["idle", "Idle"]];

function reportedAgo(at, now) {
  const minutes = Math.floor(Math.max(0, now - at) / 60000);
  if (!minutes) return "<1m ago";
  if (minutes < 60) return `${minutes}m ago`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)}h ago`;
  return `${Math.floor(minutes / 1440)}d ago`;
}

function agentLanes() {
  const groups = Object.fromEntries(LANES.map(([status]) => [status, []]));
  const raw = new Map();
  const children = new Map();
  for (const terminal of terminals()) {
    raw.set(terminal.address, terminal);
    if (terminal.parent && terminal.state === "live") {
      const siblings = children.get(terminal.parent);
      if (siblings) siblings.push(terminal);
      else children.set(terminal.parent, [terminal]);
    }
  }
  const archived = new Set(shared("jammaloo.archivedTasks") ?? []);
  const hidden = (terminal) => {
    if (!archived.size) return false;
    for (let t = terminal; t; t = raw.get(t.parent)) {
      const task = t.labels?.["jammaloo.task"];
      if (task) return archived.has(task);
    }
    return false;
  };
  const queue = [];
  const seen = new Set();
  for (const a of agents()) {
    const terminal = raw.get(a.address);
    if (hidden(terminal)) continue;
    const card = {
      address: a.address, pane: a.pane, program: a.program, space: a.space_name,
      title: a.pane_name || a.title || a.tab_name || a.program.name,
      focused: a.focused, at: terminal?.status_ms, startedAt: terminal?.created_ms,
    };
    groups[a.status].push(card);
    queue.push(card);
    seen.add(a.address);
  }
  // Unkept sub-agents are not in agents(). Walk each visible agent's live
  // descendants, including helpers behind intermediate terminals without status.
  for (let i = 0; i < queue.length; i++) {
    const owner = queue[i];
    for (const child of children.get(owner.address) ?? []) {
      if (seen.has(child.address) || hidden(child)) continue;
      seen.add(child.address);
      const card = {
        address: child.address, pane: null, program: child.program, space: owner.space,
        title: child.name || child.title || child.program?.name || child.address,
        focused: false, at: child.status_ms, startedAt: child.created_ms,
      };
      queue.push(card);
      const status = child.status === "error" ? "blocked" : child.status;
      if (Object.hasOwn(groups, status)) groups[status].push(card);
    }
  }
  for (const [status] of LANES) {
    groups[status].sort((a, b) => {
      const aAt = a.at > 0 ? a.at : a.startedAt ?? 0;
      const bAt = b.at > 0 ? b.at : b.startedAt ?? 0;
      return bAt - aAt;
    });
  }
  return groups;
}

function openAgent(card) {
  run("layout.select", { stack: "jammaloo-view", child: "main" });
  if (card.pane) run("pane.focus", { pane: card.pane });
  else run("terminal.peek", { terminal: card.address });
}

function agentCard(t, color, card, now) {
  const program = card.program;
  const icon = program?.icon && (program.tint ? svg(program.icon).text_color(t.muted) : image(program.icon));
  return v_flex().id(`status-agent-${card.address}`).w_full().flex_none().relative().overflow_hidden()
    .p(10).pl(13).gap(5).rounded(7).border(1).border_color(card.focused ? color : t.border)
    .bg(t.surface).cursor_pointer().hover(el => el.bg(t.hover))
    .on_click(() => openAgent(card))
    .child(div().absolute().left(0).top(0).bottom(0).w(3).bg(color))
    .child(h_flex().gap(5).items_center().text_size(11).text_color(t.muted)
      .when(!!icon, el => el.child(icon.size(13).flex_none()))
      .child(div().min_w(0).flex_1().truncate().child(program?.name ?? "Agent"))
      .child(div().flex_none().text_color(t.dim).child(card.address)))
    .child(div().truncate().text_size(13).font_semibold().text_color(t.foreground).child(card.title))
    .child(h_flex().gap(4).items_center().text_size(11).text_color(t.dim)
      .child(div().min_w(0).flex_1().truncate().child(card.space || ""))
      .child(div().flex_none().child(card.at > 0
        ? `status ${reportedAgo(card.at, now)}`
        : card.startedAt > 0 ? `started ${reportedAgo(card.startedAt, now)}` : "time unknown")));
}

export default class AgentStatus extends View {
  init(_props, cx) {
    cx.timer.every(30000, cx => cx.notify());
  }

  render() {
    const t = theme();
    const groups = agentLanes();
    const now = Date.now();
    return h_flex().id("agent-status").size_full().min_h(0).items_stretch().overflow_x_scroll().px(10).gap(12).bg(t.canvas)
      .children(LANES.map(([status, label]) => {
        const color = t[status] ?? t.dim;
        const cards = groups[status];
        return v_flex().id(`status-lane-${status}`).flex_1().min_w(170).min_h(0)
          .child(h_flex().h(36).px(4).gap(7).flex_none().items_center()
            .child(div().size(7).rounded(4).bg(color))
            .child(div().text_size(12.5).font_semibold().text_color(t.foreground).child(label))
            .child(div().px(4).rounded(4).text_size(11).text_color(color).child(String(cards.length))))
          .child(v_flex().id(`status-list-${status}`).flex_1().min_h(0).gap(8).pb(10).overflow_y_scroll()
            .children(cards.map(card => agentCard(t, color, card, now)))
            .when(cards.length === 0, el => el.child(div().px(4).text_size(11).text_color(t.dim).child("No agents"))));
      }));
  }
}
