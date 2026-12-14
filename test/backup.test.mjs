import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {backupHistory,recoverHistory,copyValidatedHistory} from '../backup.mjs';
function fixture(t) {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ao-backup-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  fs.writeFileSync(path.join(dir,'tasks.json'),'[{"id":"one"}]');
  return dir;
}
test('backup is exact and recovery never replaces current history',t=>{
  const d=fixture(t), source=path.join(d,'tasks.json');
  const b=backupHistory(d);
  assert.equal(fs.readFileSync(b,'utf8'),'[{"id":"one"}]');
  fs.writeFileSync(source,'[{"id":"two"}]');
  const result=recoverHistory(d,path.basename(b));
  assert.equal(fs.readFileSync(result,'utf8'),'[{"id":"one"}]');
  assert.equal(fs.readFileSync(source,'utf8'),'[{"id":"two"}]');
  assert.throws(()=>recoverHistory(d,path.basename(b)),{code:'EEXIST'});
});
test('invalid history does not create a backup',t=>{
  const d=fixture(t);fs.writeFileSync(path.join(d,'tasks.json'),'{}');
  assert.throws(()=>backupHistory(d));
  assert.ok(!fs.existsSync(path.join(d,'backups')));
});
test('recovery rejects traversal and arbitrary filenames',t=>{
  const d=fixture(t);
  for(const name of ['../tasks.json','tasks.json','/tmp/x','..\\tasks.json']) assert.throws(()=>recoverHistory(d,name));
});
test('existing destination cannot be overwritten',t=>{
  const d=fixture(t), dest=path.join(d,'existing.json');
  fs.writeFileSync(dest,'keep');
  assert.throws(()=>copyValidatedHistory(path.join(d,'tasks.json'),dest),{code:'EEXIST'});
  assert.equal(fs.readFileSync(dest,'utf8'),'keep');
});
