import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { diagnose } from '../doctor.mjs';

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'agents-office-doctor-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(root, 'brain'));
  fs.writeFileSync(path.join(root, 'office.config.json'), JSON.stringify({ port: 4520, brain: './brain' }));
  return root;
}
const status = (report, id) => report.checks.find(c => c.id === id).status;

test('valid config and missing build are reported without failure', t => {
  const r = diagnose(fixture(t), {}, '20.0.0');
  assert.equal(r.ok, true);
  assert.equal(status(r, 'build'), 'warning');
});
test('old Node fails', t => {
  assert.equal(status(diagnose(fixture(t), {}, '18.0.0'), 'node'), 'error');
});
test('invalid local JSON is not silently ignored', t => {
  const root = fixture(t);
  fs.writeFileSync(path.join(root, 'office.config.local.json'), '{');
  assert.equal(diagnose(root, {}, '20.0.0').ok, false);
});
test('environment overrides and invalid port', t => {
  const root = fixture(t);
  fs.writeFileSync(path.join(root, 'office.config.local.json'), '{"port":9000}');
  assert.equal(status(diagnose(root, { PORT: '65536' }, '20.0.0'), 'port'), 'error');
  assert.equal(status(diagnose(root, { PORT: '65535' }, '20.0.0'), 'port'), 'ok');
});
test('missing brain fails', t => {
  assert.equal(status(diagnose(fixture(t), { AO_BRAIN: 'missing' }, '20.0.0'), 'brain'), 'error');
});
test('secret value and private directory are never printed', t => {
  const secret = 'test-secret-not-real';
  const privatePath = 'test-private-folder';
  const r = diagnose(fixture(t), { ANTHROPIC_API_KEY: secret, AO_BRAIN: privatePath }, '20.0.0');
  assert.ok(!JSON.stringify(r).includes(secret));
  assert.ok(!JSON.stringify(r).includes(privatePath));
});
