// Agents Office — personal noncommercial fork, Govind Singh Kushwah.
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';

export function copyValidatedHistory(source, destination) {
  const bytes = fs.readFileSync(source);
  if (!Array.isArray(JSON.parse(bytes.toString('utf8')))) throw new Error('Task history must be an array.');
  fs.mkdirSync(path.dirname(destination), { recursive: true, mode: 0o700 });
  // Exclusive creation protects originals and prior snapshots.
  fs.writeFileSync(destination, bytes, { flag: 'wx', mode: 0o600 });
  return destination;
}

export function backupHistory(dataDir) {
  const name = 'tasks-' + randomUUID() + '.json';
  return copyValidatedHistory(path.join(dataDir, 'tasks.json'), path.join(dataDir, 'backups', name));
}

export function recoverHistory(dataDir, name) {
  if (typeof name !== 'string' || !/^tasks-[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.json$/.test(name)) throw new Error('Invalid backup filename.');
  // Recovery produces a candidate only; the running server's history is never replaced.
  return copyValidatedHistory(path.join(dataDir, 'backups', name), path.join(dataDir, 'recovered-' + name));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const data = path.join(path.dirname(fileURLToPath(import.meta.url)), 'data');
  try {
    const [action, name] = process.argv.slice(2);
    if (action === 'backup' && !name) console.log('Saved private backup:', path.basename(backupHistory(data)));
    else if (action === 'recover' && name) console.log('Recovery candidate:', path.basename(recoverHistory(data, name)));
    else throw new Error('Usage: node backup.mjs backup | recover <backup-filename>');
  } catch { console.error('Backup/recovery failed. Check the usage, source JSON and whether the destination already exists. Existing files were not replaced.'); process.exitCode = 1; }
}
