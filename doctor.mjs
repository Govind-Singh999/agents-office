// Agents Office: read-only preflight diagnostics contributed by Govind Singh Kushwah.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export function diagnose(root, env = process.env, version = process.versions.node) {
  const checks = [];
  const add = (id, status, message) => checks.push({ id, status, message });
  const major = Number(version.split('.')[0]);
  add('node', major >= 20 ? 'ok' : 'error', major >= 20 ? 'Node meets minimum version.' : 'Install Node.js 20 or later.');
  const read = (name, required) => {
    try {
      const value = JSON.parse(fs.readFileSync(path.join(root, name), 'utf8'));
      if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error();
      add(name, 'ok', 'Valid JSON object.');
      return value;
    } catch (error) {
      if (!required && error.code === 'ENOENT') return {};
      add(name, 'error', 'Missing, unreadable or invalid JSON object.');
      return {};
    }
  };
  const base = read('office.config.json', true);
  const local = read('office.config.local.json', false);
  const cfg = { ...base, ...local };
  const rawPort = env.PORT || cfg.port || 4520;
  const port = Number(rawPort);
  const validPort = ['number', 'string'].includes(typeof rawPort) && Number.isInteger(port) && port >= 1 && port <= 65535;
  add('port', validPort ? 'ok' : 'error', validPort ? 'Port is valid.' : 'Set a port from 1 to 65535.');
  const brain = env.AO_BRAIN || cfg.brain || './brain';
  try {
    if (typeof brain !== 'string' || !fs.statSync(path.resolve(root, brain)).isDirectory()) throw new Error();
    fs.accessSync(path.resolve(root, brain), fs.constants.R_OK);
    add('brain', 'ok', 'Brain directory is readable.');
  } catch { add('brain', 'error', 'Brain directory missing or unreadable. Check AO_BRAIN or config.'); }
  const deps = fs.existsSync(path.join(root, 'node_modules', 'esbuild', 'package.json')) && fs.existsSync(path.join(root, 'node_modules', 'd3-force', 'package.json')) && fs.existsSync(path.join(root, 'node_modules', 'three', 'package.json'));
  add('dependencies', deps ? 'ok' : 'warning', deps ? 'Core package markers found.' : 'Run npm install before building.');
  const built = fs.existsSync(path.join(root, 'dist', 'command-centre-v2.html'));
  add('build', built ? 'ok' : 'warning', built ? 'Built HTML found.' : 'Run npm run build after installing dependencies.');
  add('auth', 'info', env.ANTHROPIC_API_KEY ? 'API key variable is set; not validated.' : 'API key variable not set; verify Claude Code login separately.');
  return { ok: !checks.some(c => c.status === 'error'), checks };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const report = diagnose(path.dirname(fileURLToPath(import.meta.url)));
  if (process.argv.includes('--json')) console.log(JSON.stringify(report, null, 2));
  else for (const check of report.checks) console.log(`[${check.status.toUpperCase()}] ${check.id}: ${check.message}`);
  process.exitCode = report.ok ? 0 : 1;
}
