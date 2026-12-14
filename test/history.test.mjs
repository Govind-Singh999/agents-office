import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readHistory, writeHistory, agentReport, dashboard } from '../history.mjs';

function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ao-history-'));
  t.after(() => fs.rmSync(dir, { recursive:true, force:true }));
  return path.join(dir, 'tasks.json');
}
test('missing history is empty and writes round trip', t => {
  const f = fixture(t);
  assert.deepEqual(readHistory(f), []);
  writeHistory(f, [{id:'a'}]); writeHistory(f, [{id:'b'}]);
  assert.deepEqual(readHistory(f), [{id:'b'}]);
  assert.deepEqual(fs.readdirSync(path.dirname(f)), ['tasks.json']);
});
test('malformed history is preserved', t => {
  const f = fixture(t); fs.writeFileSync(f, '{');
  assert.throws(() => readHistory(f)); assert.throws(() => writeHistory(f, []));
  assert.equal(fs.readFileSync(f, 'utf8'), '{');
});
test('non-array history and invalid writes rejected', t => {
  const f = fixture(t); fs.writeFileSync(f, '{}');
  assert.throws(() => readHistory(f)); assert.throws(() => writeHistory(f, {}));
  assert.equal(fs.readFileSync(f, 'utf8'), '{}');
});
test('agent report includes idle agents, excludes unknown identifiers and secrets', () => {
  const r = agentReport([{agent:'a',state:'done',error:true,text:'secret'}, {agent:'unknown',state:'done'}], [{id:'a'},{id:'b'}]);
  assert.equal(r[0].counts.failed, 1); assert.equal(r[1].total, 0);
  assert.ok(!JSON.stringify(r).includes('secret')); assert.deepEqual(r.map(a => a.agent), ['a', 'b']);
});
test('dashboard is accessible, escaped and retains licence', () => {
  const html = dashboard([{agent:'<script>',state:'next',text:'secret'}], [{id:'<script>'}]);
  assert.ok(html.includes('&lt;script&gt;')); assert.ok(!html.includes('<script>')); assert.ok(!html.includes('secret'));
  assert.ok(html.includes('scope="col"')); assert.ok(html.includes('Sahni.ai')); assert.ok(html.includes('PolyForm Noncommercial'));
});

test('agent query and active filters preserve global totals and escape input', () => {
  const tasks = [{agent:'alpha',state:'next'},{agent:'beta',state:'done'}];
  const roster = [{id:'alpha'},{id:'beta'},{id:'idle'}];
  const html = dashboard(tasks, roster, {query:'ALP',active:true});
  assert.ok(html.includes('Total tasks: 2'));
  assert.ok(html.includes('scope="row">alpha'));
  assert.ok(!html.includes('scope="row">beta'));
  assert.ok(!dashboard(tasks, roster, {active:true}).includes('scope="row">idle'));
  assert.ok(dashboard(tasks, roster, {query:'<img>'}).includes('value="&lt;img&gt;"'));
  assert.ok(dashboard(tasks, roster, {query:'missing'}).includes('No matching agents.'));
});
test('automatic refresh is opt-in and preserves URL filters', () => {
  const off = dashboard([], []);
  const on = dashboard([], [], {query:'a b',active:true,refresh:true});
  assert.ok(!off.includes('http-equiv="refresh"'));
  assert.ok(on.includes('http-equiv="refresh"'));
  assert.ok(on.includes('/analytics?q=a+b&amp;active=1&amp;refresh=1'));
});
