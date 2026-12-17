import { test } from 'node:test';
import assert from 'node:assert/strict';
import { agentsForIssues, indexIssueAgents, jiraReceiptUrl } from '../mods/jammaloo-board/jira/issue-agents.js';

const issue = 'https://example.atlassian.net/browse/APP-42';
const otherSite = 'https://another.atlassian.net/browse/APP-42';
const otherIssue = 'https://example.atlassian.net/browse/APP-43';
const world = { live: new Map(), terms: new Map(), spaces: [], machines: [] };
const byAddress = (...rows) => new Map(rows.map((row) => [row.address, row]));
const board = (...tasks) => ({ schema: 1, tasks });

test('task links attach every row; row links attach only the mentioning agent, on the right Jira site', () => {
  const issues = indexIssueAgents(board(
    { id: 'task', notes: `Work on [this ticket](${issue}?view=work)`, agents: [
      { address: 't1', links: [{ u: issue }, { u: otherIssue }] }, { address: 't2' },
    ] },
    { id: 'other', agents: [{ address: 't3', links: [otherSite] }] },
    { id: 'not-an-issue', notes: `${issue}0`, agents: [{ address: 't4' }] },
  ));
  const rows = agentsForIssues(issues, world);
  const addresses = (url) => rows(url).map((row) => row.address);
  assert.deepEqual(addresses(issue), ['t1', 't2']);
  assert.deepEqual(addresses(otherIssue), ['t1']);
  assert.deepEqual(addresses(otherSite), ['t3']);
  assert.deepEqual(addresses('https://example.atlassian.net/browse/APP-4'), []);
});

test('live rows open their pane; unavailable and ended agents stay visible without opening stale panes', () => {
  const issues = indexIssueAgents(board(
    { id: 'history', notes: issue, agents: [{ address: 't1', name: 'Old name' }] },
    { id: 'task', notes: issue, agents: [
      { address: 'remote/t1', name: 'Remote agent' }, { address: 't1', name: 'Current name' },
      { address: 't2', name: 'Closed agent' }, { address: 't3', name: 'Reused terminal' },
    ] },
  ));
  const rows = agentsForIssues(issues, {
    ...world,
    live: byAddress(
      { address: 't1', pane: 'pane-1', title: 'Working label', space_name: 'Project', status: 'blocked' },
      { address: 't3', pane: 'pane-3', title: 'Unrelated agent', status: 'idle' },
    ),
    terms: byAddress(
      { address: 't1', state: 'live', labels: { 'jammaloo.task': 'task' } },
      { address: 't3', state: 'live', labels: { 'jammaloo.task': 'unrelated' } },
    ),
  });
  assert.deepEqual(rows(issue).map(({ name, status, pane, machine }) => [name, status, pane, machine]), [
    ['Working label', 'blocked', 'pane-1', null],
    ['Remote agent', 'away', undefined, 'remote'],
    ['Closed agent', 'ended', undefined, null],
    ['Reused terminal', 'ended', undefined, null],
  ]);
});

test('Jira launch receipts survive edits to notes; PRs stay with the agent that mentioned them', () => {
  const pr = { u: 'https://github.com/org/repo/pull/10', at: 42 };
  const receipt = { id: 'jira-launched', jiraUrl: issue, notes: 'Notes edited', agents: [
    { address: 't1', links: [pr] }, { address: 't2' },
  ] };
  const linked = { id: 'local', notes: issue, agents: [{ address: 't3' }] };
  const old = { id: 'jira-old', notes: 'Changed', agents: [{ address: 't4', links: [{ u: otherIssue }] }] };
  const rows = agentsForIssues(indexIssueAgents(board(receipt, linked, old)), world);
  assert.equal(jiraReceiptUrl(linked), null);
  assert.equal(jiraReceiptUrl(receipt), issue.toLowerCase());
  assert.equal(jiraReceiptUrl(old), otherIssue.toLowerCase());
  assert.deepEqual(rows(issue).map(({ address, links, status }) => [address, links, status]), [
    ['t1', [pr], 'ended'], ['t2', undefined, 'ended'], ['t3', undefined, 'ended'],
  ]);
});
