import { test } from 'node:test';
import assert from 'node:assert/strict';
import { localRequest, summarize } from '../operations.mjs';

const req = (host, origin, remoteAddress = '127.0.0.1') => ({ headers: { host, origin }, socket: { remoteAddress } });
test('loopback and same-origin traffic allowed', () => {
  assert.equal(localRequest(req('localhost:4520', 'http://localhost:4520'), 4520), true);
  assert.equal(localRequest(req('[::1]:4520', undefined, '::1'), 4520), true);
  assert.equal(localRequest(req('127.0.0.1:4520', undefined, '::ffff:127.0.0.1'), 4520), true);
});
test('remote traffic denied', () => assert.equal(localRequest(req('localhost:4520', undefined, '192.168.1.2'), 4520), false));
test('DNS rebinding host and absent host denied', () => {
  assert.equal(localRequest(req('evil.example:4520'), 4520), false);
  assert.equal(localRequest(req(undefined), 4520), false);
});
test('foreign and opaque origins denied', () => {
  assert.equal(localRequest(req('localhost:4520', 'https://evil.example'), 4520), false);
  assert.equal(localRequest(req('localhost:4520', 'null'), 4520), false);
});
test('all states classified and failures distinct', () => {
  const r = summarize([{state:'scheduled'}, {state:'next'}, {state:'doing'}, {state:'waiting'}, {state:'done'}, {state:'done',error:true}, null]);
  assert.deepEqual(r.counts, {scheduled:1,next:1,doing:1,waiting:1,done:1,failed:1,unknown:1});
  assert.equal(r.total, 7);
});
test('mean uses only successful valid timings', () => {
  const r = summarize([{state:'done',startedAt:10,doneAt:30}, {state:'done',startedAt:10,doneAt:50}, {state:'done',startedAt:50,doneAt:10}, {state:'done',error:true,startedAt:0,doneAt:999}]);
  assert.equal(r.meanSuccessfulRunMs,30); assert.equal(r.timedSuccessfulTasks,2);
});
test('private text excluded, empty and malformed input handled', () => {
  assert.ok(!JSON.stringify(summarize([{state:'next',text:'private-secret'}])).includes('private-secret'));
  assert.equal(summarize([]).meanSuccessfulRunMs,null);
  assert.throws(() => summarize({}), TypeError);
});
