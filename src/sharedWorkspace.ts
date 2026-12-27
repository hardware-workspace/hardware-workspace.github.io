import { useEffect, useRef, useState } from 'react';
import { supabase } from './supabaseClient';
import { createWorkspaceSyncController, EMPTY_WORKSPACE_STATE } from './workspaceSync.js';

export function useSharedWorkspace(seed, shared) {
  const [state, setState] = useState(shared ? EMPTY_WORKSPACE_STATE : seed);
  const [ready, setReady] = useState(!shared);
  const [status, setStatus] = useState('');
  const [remoteRevision, setRemoteRevision] = useState(0);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const latest = useRef(state);
  latest.current = state;
  const controllerRef = useRef(null);

  useEffect(() => {
    if (!shared) return;
    const controller = createWorkspaceSyncController({
      rpc: (fn, args) => supabase.rpc(fn, args),
      getLatestState: () => latest.current,
      isHidden: () => document.hidden,
      onState: next => {
        latest.current = next;
        setState(next);
      },
      onRevision: setRemoteRevision,
      onReady: setReady,
      onStatus: setStatus,
      onFailed: setFailed,
    });
    controllerRef.current = controller;

    const handleWake = () => controller.wake();
    void controller.read();
    document.addEventListener('visibilitychange', handleWake);
    window.addEventListener('focus', handleWake);
    window.addEventListener('online', handleWake);
    return () => {
      controller.dispose();
      if (controllerRef.current === controller) controllerRef.current = null;
      document.removeEventListener('visibilitychange', handleWake);
      window.removeEventListener('focus', handleWake);
      window.removeEventListener('online', handleWake);
    };
  }, [shared]);

  useEffect(() => {
    if (!shared || !ready) return;
    const controller = controllerRef.current;
    if (!controller) return;
    const baseline = controller.getState().baseline;
    if (!baseline || state === baseline.state || controller.getState().conflict) return;
    const timer = setTimeout(() => {
      void controller.saveNow();
    }, 900);
    return () => clearTimeout(timer);
  }, [state, shared, ready, retry]);

  useEffect(() => {
    if (!shared) return;
    const warn = event => {
      const baseline = controllerRef.current?.getState().baseline;
      if (!baseline || latest.current === baseline.state) return;
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [shared]);

  function setter(key) {
    return value => setState(previous => {
      const next = typeof value === 'function' ? value(previous[key]) : value;
      return next === previous[key] ? previous : { ...previous, [key]: next };
    });
  }

  return {
    state,
    setter,
    ready,
    status,
    remoteRevision,
    failed,
    retryLoad() {
      controllerRef.current?.wake();
    },
    retrySave() {
      controllerRef.current?.clearConflict();
      setRetry(value => value + 1);
    },
    reload() {
      const controller = controllerRef.current;
      if (!controller || controller.getState().running) return;
      if (!window.confirm('Discard unsaved edits and reload the shared workspace?')) return;
      if (controller.reloadReset()) {
        controller.wake();
      }
    },
  };
}
