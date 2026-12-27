import assert from 'node:assert/strict';
import { createWorkspaceSyncController, EMPTY_WORKSPACE_STATE } from './workspaceSync.js';

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

function makeDeferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function makeHarness({ rpc, hidden = false, config = {} }) {
  let current = EMPTY_WORKSPACE_STATE;
  let ready = false;
  let revision = 0;
  let status = '';
  let failed = false;
  let isHiddenFlag = hidden;
  const scheduled = [];

  const controller = createWorkspaceSyncController({
    rpc,
    getLatestState: () => current,
    isHidden: () => isHiddenFlag,
    onState: next => { current = next; },
    onRevision: next => { revision = next; },
    onReady: next => { ready = next; },
    onStatus: next => { status = next; },
    onFailed: next => { failed = next; },
    schedule: (fn, ms) => {
      const entry = { fn, ms, canceled: false };
      scheduled.push(entry);
      return entry;
    },
    cancelSchedule: entry => {
      if (entry) entry.canceled = true;
    },
    config: {
      pollIntervalMs: 50,
      maxPollBackoffMs: 200,
      readTimeoutMs: 40,
      saveTimeoutMs: 40,
      saveBusyRetryMs: 10,
      ...config,
    },
  });

  return {
    controller,
    scheduled,
    setCurrent: next => { current = next; },
    setHidden: next => { isHiddenFlag = next; },
    snapshot: () => ({ current, ready, revision, status, failed }),
  };
}

// 1. Healthy initial read loads workspace and resets status.
{
  const remoteState = { ...EMPTY_WORKSPACE_STATE, projects: [{ id: 'p1', name: 'Board' }] };
  const h = makeHarness({
    rpc: async fn => {
      assert.equal(fn, 'read_shared_workspace');
      return { data: { revision: 3, state: remoteState }, error: null };
    },
  });
  await h.controller.read();
  assert.equal(h.snapshot().ready, true);
  assert.equal(h.snapshot().revision, 3);
  assert.equal(h.snapshot().current, remoteState);
  assert.equal(h.snapshot().status, '');
  assert.equal(h.scheduled.at(-1).ms, 50);
  h.controller.dispose();
}

// 2. Hidden tab skips polling; wake() triggers immediate read when visible.
{
  let reads = 0;
  const h = makeHarness({
    hidden: true,
    rpc: async () => {
      reads += 1;
      return { data: { revision: reads, state: { ...EMPTY_WORKSPACE_STATE, tasks: [{ id: `t${reads}` }] } }, error: null };
    },
  });
  await h.controller.read();
  assert.equal(reads, 1);
  // Trigger the scheduled poll while tab is hidden -> must NOT hit rpc.
  h.scheduled.at(-1).fn();
  await sleep(5);
  assert.equal(reads, 1);
  // Tab becomes visible -> wake() reads immediately.
  h.setHidden(false);
  h.controller.wake();
  await sleep(10);
  assert.equal(reads, 2);
  h.controller.dispose();
}

// 3. Consecutive failures apply exponential backoff capped at maxPollBackoffMs, then reset on success.
{
  let fail = true;
  const h = makeHarness({
    rpc: async () => {
      if (fail) return { data: null, error: { message: 'boom' } };
      return { data: { revision: 1, state: EMPTY_WORKSPACE_STATE }, error: null };
    },
  });
  await h.controller.read();
  assert.equal(h.scheduled.at(-1).ms, 50);
  await h.controller.read();
  assert.equal(h.scheduled.at(-1).ms, 100);
  await h.controller.read();
  assert.equal(h.scheduled.at(-1).ms, 200);
  await h.controller.read();
  assert.equal(h.scheduled.at(-1).ms, 200);
  assert.match(h.snapshot().status, /Could not load/);
  fail = false;
  await h.controller.read();
  assert.equal(h.controller.getState().consecutiveFailures, 0);
  assert.equal(h.snapshot().status, '');
  assert.equal(h.scheduled.at(-1).ms, 50);
  h.controller.dispose();
}

// 4. Hung read times out, unlocks running flag, and ignores stale late resolution.
{
  const staleRead = makeDeferred();
  const freshState = { ...EMPTY_WORKSPACE_STATE, tasks: [{ id: 'fresh' }] };
  let call = 0;
  const h = makeHarness({
    rpc: () => {
      call += 1;
      if (call === 1) return staleRead.promise;
      return Promise.resolve({ data: { revision: 2, state: freshState }, error: null });
    },
  });
  await h.controller.read(); // times out after 40ms
  assert.equal(h.controller.getState().running, false);
  assert.match(h.snapshot().status, /timed out/i);

  // Next read succeeds.
  await h.controller.read();
  assert.equal(h.snapshot().revision, 2);
  assert.equal(h.snapshot().current, freshState);

  // Now the old timed-out read resolves with stale revision 1 — must be ignored!
  staleRead.resolve({ data: { revision: 1, state: { ...EMPTY_WORKSPACE_STATE, tasks: [{ id: 'stale' }] } }, error: null });
  await sleep(10);
  assert.equal(h.snapshot().revision, 2);
  assert.equal(h.snapshot().current, freshState);
  h.controller.dispose();
}

// 5. Timed-out save keeps edits, marks failed, and ignores stale settlement after retry.
{
  const initialState = { ...EMPTY_WORKSPACE_STATE, tasks: [{ id: 't1', title: 'Old' }] };
  const editedState = { ...EMPTY_WORKSPACE_STATE, tasks: [{ id: 't1', title: 'New' }] };
  const staleSave = makeDeferred();
  let saveCalls = 0;
  const h = makeHarness({
    rpc: (fn, args) => {
      if (fn === 'read_shared_workspace') {
        return Promise.resolve({ data: { revision: 1, state: initialState }, error: null });
      }
      saveCalls += 1;
      assert.equal(args.expected_revision, 1);
      if (saveCalls === 1) return staleSave.promise;
      return Promise.resolve({ data: 2, error: null });
    },
  });
  await h.controller.read();
  h.setCurrent(editedState);
  await h.controller.saveNow(); // times out after 40ms
  assert.equal(h.snapshot().failed, true);
  assert.equal(h.snapshot().current, editedState);
  assert.match(h.snapshot().status, /Save timed out/);

  // User clicks retrySave() and second save succeeds.
  h.controller.clearConflict();
  await h.controller.saveNow();
  assert.equal(h.snapshot().failed, false);
  assert.equal(h.snapshot().revision, 2);
  assert.equal(h.snapshot().status, 'Saved to shared workspace');

  // Old timed-out save later rejects — must NOT flip failed back to true or clobber status.
  staleSave.reject(new Error('late network drop'));
  await sleep(10);
  assert.equal(h.snapshot().failed, false);
  assert.equal(h.snapshot().revision, 2);
  assert.equal(h.snapshot().status, 'Saved to shared workspace');
  h.controller.dispose();
}

// 6. Save waits briefly while a read is in flight, then runs once read times out (no deadlock).
{
  const initialState = { ...EMPTY_WORKSPACE_STATE, tasks: [{ id: 'base' }] };
  const editedState = { ...EMPTY_WORKSPACE_STATE, tasks: [{ id: 'edited' }] };
  const hungRead = makeDeferred();
  let readCount = 0;
  let saved = false;
  const h = makeHarness({
    rpc: (fn) => {
      if (fn === 'read_shared_workspace') {
        readCount += 1;
        return readCount === 1
          ? Promise.resolve({ data: { revision: 1, state: initialState }, error: null })
          : hungRead.promise;
      }
      saved = true;
      return Promise.resolve({ data: 2, error: null });
    },
    config: { readTimeoutMs: 40, saveBusyRetryMs: 10 },
  });
  await h.controller.read();
  const readPromise = h.controller.read();
  h.setCurrent(editedState);
  await h.controller.saveNow();
  assert.equal(saved, false); // deferred while read is running
  await readPromise; // read times out at 40ms
  // Run the scheduled save retry (ms === saveBusyRetryMs).
  const saveRetry = h.scheduled.find(entry => entry.ms === 10);
  assert.ok(saveRetry);
  saveRetry.fn();
  await sleep(10);
  assert.equal(saved, true);
  assert.equal(h.snapshot().revision, 2);
  h.controller.dispose();
}

// 7. Dirty local edits are not overwritten by background read.
{
  const initialState = { ...EMPTY_WORKSPACE_STATE, tasks: [{ id: 'base' }] };
  const editedState = { ...EMPTY_WORKSPACE_STATE, tasks: [{ id: 'local-edit' }] };
  let readCalls = 0;
  const h = makeHarness({
    rpc: async () => {
      readCalls += 1;
      return {
        data: { revision: readCalls, state: readCalls === 1 ? initialState : { ...EMPTY_WORKSPACE_STATE, tasks: [{ id: 'remote' }] } },
        error: null,
      };
    },
  });
  await h.controller.read();
  h.setCurrent(editedState);
  await h.controller.read();
  assert.equal(readCalls, 1);
  assert.equal(h.snapshot().current, editedState);
  h.controller.dispose();
}

// 8. Save conflict (40001) surfaces reload guidance and reloadReset discards local edits cleanly.
{
  const initialState = { ...EMPTY_WORKSPACE_STATE, tasks: [{ id: 'base' }] };
  const editedState = { ...EMPTY_WORKSPACE_STATE, tasks: [{ id: 'conflict' }] };
  const h = makeHarness({
    rpc: async fn => {
      if (fn === 'read_shared_workspace') return { data: { revision: 1, state: initialState }, error: null };
      return { data: null, error: { code: '40001', message: 'conflict' } };
    },
  });
  await h.controller.read();
  h.setCurrent(editedState);
  await h.controller.saveNow();
  assert.equal(h.snapshot().failed, true);
  assert.match(h.snapshot().status, /Someone else saved changes/);
  assert.equal(h.controller.reloadReset(), true);
  assert.equal(h.snapshot().failed, false);
  assert.equal(h.snapshot().current, initialState);
  h.controller.dispose();
}

console.log('Workspace sync timeout, backoff, hidden-tab, and stale-op checks passed');
