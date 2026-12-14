// Agents Office — personal noncommercial fork additions by Govind Singh Kushwah.
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { summarize } from './operations.mjs';

// A corrupt history is never treated as an empty one.
export function readHistory(file) {
  let data;
  try { data = fs.readFileSync(file, 'utf8'); }
  catch (e) { if (e.code === 'ENOENT') return []; throw e; }
  const tasks = JSON.parse(data);
  if (!Array.isArray(tasks)) throw new Error('Task history must be an array.');
  return tasks;
}

export function writeHistory(file, tasks) {
  if (!Array.isArray(tasks)) throw new TypeError('Expected a task array.');
  // Refuse to overwrite corrupt existing history.
  readHistory(file);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + '.' + randomUUID() + '.tmp';
  try {
    fs.writeFileSync(tmp, JSON.stringify(tasks, null, 2), { flag: 'wx', mode: 0o600 });
    fs.renameSync(tmp, file);
  } finally {
    try { fs.unlinkSync(tmp); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  }
}

// Only known roster identifiers and numeric state totals leave this report.
export function agentReport(tasks, agents) {
  const groups = new Map(agents.map(a => [a.id, []]));
  for (const task of tasks) if (groups.has(task?.agent)) groups.get(task.agent).push(task);
  return [...groups].map(([agent, entries]) => ({ agent, ...summarize(entries) }));
}

const esc = value => String(value).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c]);
const duration = value => value === null ? 'Not available' : (value / 1000).toFixed(1) + ' s';
export function dashboard(tasks, agents, options = {}) {
  const query = String(options.query || '').trim().slice(0, 100);
  const active = options.active === true;
  const refresh = options.refresh === true;
  const totals = summarize(tasks);
  const params = new URLSearchParams();
  if (query) params.set('q', query);
  if (active) params.set('active', '1');
  if (refresh) params.set('refresh', '1');
  const self = '/analytics' + (params.size ? '?' + params.toString() : '');
  const rows = agentReport(tasks, agents).filter(a => a.agent.toLowerCase().includes(query.toLowerCase()) && (!active || a.total > 0)).map(a => '<tr><th scope="row">' + esc(a.agent) + '</th><td>' + a.total + '</td><td>' + a.counts.doing + '</td><td>' + a.counts.waiting + '</td><td>' + a.counts.done + '</td><td>' + a.counts.failed + '</td><td>' + duration(a.meanSuccessfulRunMs) + '</td></tr>').join('');
  const states = Object.entries(totals.counts).map(([k,v]) => '<dt>' + esc(k) + '</dt><dd>' + v + '</dd>').join('');
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' + (refresh ? '<meta http-equiv="refresh" content="15;url=' + esc(self) + '">' : '') + '<title>Agents Office — Task analytics</title><style>body{font:system-ui,sans-serif;font-family:system-ui,sans-serif;line-height:1.5;max-width:960px;margin:auto;padding:1rem;color:#172033;background:#fff}a{color:#1644a0}a:focus-visible{outline:3px solid #1644a0;outline-offset:3px}nav{display:flex;gap:1rem;flex-wrap:wrap}dl{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));max-width:24rem}dd{font-weight:bold}table{border-collapse:collapse;width:100%}th,td{padding:.5rem;text-align:left;border-bottom:1px solid #ccd3df}.scroll{overflow:auto}footer{margin-top:2rem;border-top:1px solid #ccd3df;padding-top:1rem}@media(prefers-color-scheme:dark){body{background:#111827;color:#f1f5f9}a{color:#9cc5ff}a:focus-visible{outline-color:#9cc5ff}}</style></head><body><header><a href="https://sahni.ai">BY sahni.ai_</a><h1>Agents Office — Task analytics</h1><nav aria-label="Dashboard"><a href="/">Back to office</a><a href="' + esc(self) + '">Refresh</a><a href="/api/task-report" download="agents-office-report.json">Export aggregate JSON</a></nav></header><main><p>Read-only snapshot. Task records, not individual attempts; failed runs excluded from mean duration.</p><h2>Total tasks: ' + totals.total + '</h2><dl>' + states + '</dl><p>Mean successful run: ' + duration(totals.meanSuccessfulRunMs) + '</p><h2>Agent performance</h2><form action="/analytics" method="get"><label for="query">Filter agent ID</label> <input id="query" name="q" maxlength="100" value="' + esc(query) + '"> <label><input type="checkbox" name="active" value="1"' + (active ? ' checked' : '') + '> With tasks only</label> <label><input type="checkbox" name="refresh" value="1"' + (refresh ? ' checked' : '') + '> Refresh every 15 seconds</label> <button type="submit">Apply</button> <a href="/analytics">Reset</a></form><p>Totals and exported report include all agents; filters affect the table only.</p><div class="scroll" tabindex="0" role="region" aria-label="Agent performance table"><table><caption>Counts by roster identifier</caption><thead><tr><th scope="col">Agent</th><th scope="col">Total</th><th scope="col">Running</th><th scope="col">Approval</th><th scope="col">Done</th><th scope="col">Failed</th><th scope="col">Mean run</th></tr></thead><tbody>' + (rows || '<tr><td colspan="7">No matching agents.</td></tr>') + '</tbody></table></div></main><footer>© 2026 Sahni.ai · Agents Office · PolyForm Noncommercial 1.0.0 · free for personal and internal use · not for resale<br>Modified by Govind Singh Kushwah for noncommercial testing.</footer></body></html>';
}
