// Agents Office — noncommercial personal fork utilities, Govind Singh Kushwah.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// The original server is local-only in intent. Reject remote peers, untrusted
// Host values (DNS rebinding) and cross-origin browser writes.
export function localRequest(req, port) {
  const hosts = new Set([`localhost:${port}`, `127.0.0.1:${port}`, `[::1]:${port}`]);
  if (Number(port) === 80) for (const host of ['localhost', '127.0.0.1', '[::1]']) hosts.add(host);
  if (!['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket?.remoteAddress)) return false;
  const host = req.headers?.host;
  if (!hosts.has(host)) return false;
  const origin = req.headers?.origin;
  return origin === undefined || origin === `http://${host}`;
}

// Aggregate only metadata: never emit task text, notes, results or agent names.
export function summarize(tasks) {
  if (!Array.isArray(tasks)) throw new TypeError('Expected a task array.');
  const counts = { scheduled: 0, next: 0, doing: 0, waiting: 0, done: 0, failed: 0, unknown: 0 };
  let elapsed = 0, timed = 0;
  for (const task of tasks) {
    const state = task?.state;
    const key = state === 'done' && task.error === true ? 'failed' : ['scheduled', 'next', 'doing', 'waiting', 'done'].includes(state) ? state : 'unknown';
    counts[key]++;
    if (key === 'done' && Number.isFinite(task.startedAt) && Number.isFinite(task.doneAt) && task.startedAt >= 0 && task.doneAt >= task.startedAt) {
      elapsed += task.doneAt - task.startedAt; timed++;
    }
  }
  return { total: tasks.length, counts, timedSuccessfulTasks: timed, meanSuccessfulRunMs: timed ? Math.round(elapsed / timed) : null };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const file = path.join(path.dirname(fileURLToPath(import.meta.url)), 'data', 'tasks.json');
    let tasks;
    try { tasks = JSON.parse(fs.readFileSync(file, 'utf8')); }
    catch (e) { if (e.code === 'ENOENT') tasks = []; else throw e; }
    console.log(JSON.stringify(summarize(tasks), null, 2));
  } catch { console.error('Could not read task history as a JSON array. No data changed.'); process.exitCode = 1; }
}
