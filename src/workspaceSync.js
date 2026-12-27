import { computeBackoffDelay, REQUEST_TIMEOUT_CODE, withTimeout } from './requestTimeout.js';

export const EMPTY_WORKSPACE_STATE = {
  productLines: [],
  projects: [],
  tasks: [],
  comments: [],
  activityLog: [],
};

export const DEFAULT_SYNC_CONFIG = {
  pollIntervalMs: 5000,
  maxPollBackoffMs: 60000,
  readTimeoutMs: 15000,
  saveTimeoutMs: 20000,
  saveBusyRetryMs: 150,
};

export function createWorkspaceSyncController({
  rpc,
  getLatestState,
  isHidden = () => false,
  onState = () => {},
  onRevision = () => {},
  onReady = () => {},
  onStatus = () => {},
  onFailed = () => {},
  schedule = (fn, ms) => setTimeout(fn, ms),
  cancelSchedule = (id) => clearTimeout(id),
  config = {},
}) {
  const cfg = { ...DEFAULT_SYNC_CONFIG, ...config };
  let active = true;
  let baseline = null;
  let running = false;
  let conflict = false;
  let opSeq = 0;
  let activeOpId = 0;
  let latestReadId = 0;
  let consecutiveFailures = 0;
  let pollTimer = null;
  let saveTimer = null;

  function setFailed(next) {
    conflict = next;
    onFailed(next);
  }

  function scheduleNext(delayMs) {
    if (!active) return;
    if (pollTimer !== null) cancelSchedule(pollTimer);
    pollTimer = schedule(() => {
      pollTimer = null;
      if (!active) return;
      if (isHidden()) {
        scheduleNext(cfg.pollIntervalMs);
        return;
      }
      void read();
    }, delayMs);
  }

  async function read() {
    if (!active) return;
    const latest = getLatestState();
    if (running || (baseline && latest !== baseline.state)) {
      scheduleNext(cfg.pollIntervalMs);
      return;
    }
    const before = baseline;
    const expectedState = before?.state ?? EMPTY_WORKSPACE_STATE;
    const opId = ++opSeq;
    running = true;
    activeOpId = opId;
    latestReadId = opId;
    try {
      const { data, error } = await withTimeout(
        rpc('read_shared_workspace'),
        cfg.readTimeoutMs,
        'Reading the shared workspace timed out.',
      );
      if (
        !active ||
        opId !== latestReadId ||
        opId !== activeOpId ||
        getLatestState() !== expectedState
      ) {
        return;
      }
      if (error || !data?.state) throw error || new Error('Workspace unavailable');
      if (!before || data.revision !== before.revision) {
        baseline = data;
        onState(data.state);
        onRevision(data.revision);
      }
      consecutiveFailures = 0;
      onReady(true);
      onStatus('');
    } catch (error) {
      if (active && opId === latestReadId && opId === activeOpId) {
        consecutiveFailures += 1;
        const nextDelay = computeBackoffDelay(
          cfg.pollIntervalMs,
          consecutiveFailures - 1,
          cfg.maxPollBackoffMs,
        );
        const seconds = Math.max(1, Math.round(nextDelay / 1000));
        onStatus(
          error?.code === REQUEST_TIMEOUT_CODE
            ? `Shared workspace database timed out. Retrying automatically in ${seconds}s.`
            : `Could not load the shared workspace. Retrying automatically in ${seconds}s.`,
        );
        running = false;
        scheduleNext(nextDelay);
        return;
      }
    } finally {
      if (activeOpId === opId) running = false;
    }
    scheduleNext(cfg.pollIntervalMs);
  }

  async function saveNow() {
    if (!active || conflict || !baseline) return;
    const snapshot = getLatestState();
    if (snapshot === baseline.state) return;
    if (running) {
      if (saveTimer !== null) cancelSchedule(saveTimer);
      saveTimer = schedule(() => {
        saveTimer = null;
        void saveNow();
      }, cfg.saveBusyRetryMs);
      return;
    }
    const opId = ++opSeq;
    running = true;
    activeOpId = opId;
    onStatus('Saving workspace…');
    try {
      const { data, error } = await withTimeout(
        rpc('save_shared_workspace', {
          expected_revision: baseline.revision,
          next_state: snapshot,
        }),
        cfg.saveTimeoutMs,
        'Save timed out waiting for the database.',
      );
      if (!active || activeOpId !== opId) return;
      if (error) throw error;
      baseline = { revision: data, state: snapshot };
      onRevision(data);
      setFailed(false);
      onStatus(getLatestState() === snapshot ? 'Saved to shared workspace' : 'Saving workspace…');
    } catch (error) {
      if (!active || activeOpId !== opId) return;
      setFailed(true);
      onStatus(
        error?.code === '40001'
          ? 'Someone else saved changes. Your edits are still on this screen. Reload the shared copy before editing again.'
          : error?.code === '42501' || error?.code === '22023'
          ? error.message
          : error?.code === REQUEST_TIMEOUT_CODE
          ? 'Save timed out waiting for the database. Your edits remain on this screen. Reload or retry save once the connection recovers.'
          : `Save failed (${error?.code || 'network'}): ${error?.message || 'Connection unavailable'}. Your edits remain on this screen. Retry save when the issue is resolved.`,
      );
    } finally {
      if (activeOpId === opId) running = false;
    }
  }

  function wake() {
    if (!active || isHidden()) return;
    consecutiveFailures = 0;
    if (pollTimer !== null) {
      cancelSchedule(pollTimer);
      pollTimer = null;
    }
    void read();
  }

  function clearConflict() {
    setFailed(false);
  }

  function reloadReset() {
    if (running) return false;
    setFailed(false);
    const target = baseline?.state ?? EMPTY_WORKSPACE_STATE;
    onState(target);
    return true;
  }

  function dispose() {
    active = false;
    if (pollTimer !== null) {
      cancelSchedule(pollTimer);
      pollTimer = null;
    }
    if (saveTimer !== null) {
      cancelSchedule(saveTimer);
      saveTimer = null;
    }
  }

  return {
    read,
    saveNow,
    wake,
    clearConflict,
    reloadReset,
    dispose,
    getState: () => ({
      running,
      conflict,
      consecutiveFailures,
      baseline,
    }),
  };
}
