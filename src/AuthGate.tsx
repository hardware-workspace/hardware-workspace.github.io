import { Eye, EyeOff } from 'lucide-react';
import React, { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from './supabaseClient';
import { isTransientAccessError, loadWorkspaceAccess, signupRole } from './accountAccess.js';
import { withTimeout } from './requestTimeout.js';
import './auth.css';
import SignalPulse from './SignalPulse';
import CircuitElectricityOverlay from './CircuitElectricityOverlay';
import PcbSplashLoader from './PcbSplashLoader';
import circuitVideo from './assets/vid.mp4';

const Workspace = lazy(() => import('./App'));
const Admin = lazy(() => import('./AdminPage'));
const authRedirectUrl = new URL(import.meta.env.BASE_URL, location.origin).href;
const SLOW_CHECK_HINT_MS = 4000;
const CHECKING_WATCHDOG_MS = 15000;
const SIGN_OUT_TIMEOUT_MS = 5000;

export default function AuthGate() {
  const identityRef = useRef(null);
  const accountRef = useRef(null);
  const generationRef = useRef(0);
  const aliveRef = useRef(true);

  const [showPassword, setShowPassword] = useState(false);
  const [account, setAccount] = useState(null);
  const [admin, setAdmin] = useState(false);
  const [page, setPage] = useState(false);
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState('member');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(!!supabase);
  const [slowCheck, setSlowCheck] = useState(false);
  const [accessBlocked, setAccessBlocked] = useState(false);

  accountRef.current = account;

  const verifyAccess = useCallback(async ({ silent = false, userId = null } = {}) => {
    if (!supabase) return;
    const ticket = ++generationRef.current;
    if (userId) identityRef.current = userId;
    if (!silent) {
      setChecking(true);
      setSlowCheck(false);
      setAccessBlocked(false);
      setMessage('');
    }
    try {
      const access = await loadWorkspaceAccess(supabase);
      if (!aliveRef.current || ticket !== generationRef.current) return;
      identityRef.current = access.account.id;
      setAccount(access.account);
      setAdmin(access.systemAdmin);
      setAccessBlocked(false);
      setMessage('');
    } catch (err) {
      if (!aliveRef.current || ticket !== generationRef.current) return;
      const transient = isTransientAccessError(err);
      if (silent && transient && accountRef.current) {
        // Keep an already-verified workspace open across transient background refresh blips.
        return;
      }
      if (transient) {
        setAccount(null);
        setAdmin(false);
        setPage(false);
        setAccessBlocked(true);
        setMessage(err?.message || 'The workspace database is taking too long to respond. Please try again in a moment.');
      } else {
        identityRef.current = null;
        setAccount(null);
        setAdmin(false);
        setPage(false);
        setAccessBlocked(false);
        setMessage(err?.message || 'Unable to verify your workspace access.');
      }
    } finally {
      if (aliveRef.current && ticket === generationRef.current) {
        setChecking(false);
        setSlowCheck(false);
      }
    }
  }, []);

  useEffect(() => {
    aliveRef.current = true;
    if (!supabase) return;
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      const sameUser = !!session?.user?.id && identityRef.current === session.user.id;
      const alreadyLoaded = sameUser && !!accountRef.current;
      if (!sameUser) {
        setAccount(null);
        setAdmin(false);
        setPage(false);
      }
      if (event === 'PASSWORD_RECOVERY') {
        generationRef.current += 1;
        identityRef.current = null;
        setAccount(null);
        setAdmin(false);
        setPage(false);
        setMode('update');
        setAccessBlocked(false);
        setChecking(false);
        setSlowCheck(false);
        return;
      }
      if (!session) {
        generationRef.current += 1;
        identityRef.current = null;
        setAccount(null);
        setAdmin(false);
        setPage(false);
        setAccessBlocked(false);
        setChecking(false);
        setSlowCheck(false);
        return;
      }
      // Run outside the synchronous onAuthStateChange callback to avoid auth-lock re-entry.
      setTimeout(() => {
        if (!aliveRef.current) return;
        void verifyAccess({ silent: alreadyLoaded, userId: session.user.id });
      }, 0);
    });
    return () => {
      aliveRef.current = false;
      data.subscription.unsubscribe();
    };
  }, [verifyAccess]);

  // Safety watchdog: even if auth initialization or browser locks stall before returning,
  // never trap the user on the splash screen indefinitely.
  useEffect(() => {
    if (!checking) {
      setSlowCheck(false);
      return;
    }
    const hintTimer = window.setTimeout(() => {
      if (aliveRef.current) setSlowCheck(true);
    }, SLOW_CHECK_HINT_MS);
    const watchdogTimer = window.setTimeout(() => {
      if (!aliveRef.current) return;
      generationRef.current += 1;
      setChecking(false);
      setSlowCheck(false);
      setAccessBlocked(true);
      setMessage('Checking workspace access is taking longer than expected. Please retry or sign in again.');
    }, CHECKING_WATCHDOG_MS);
    return () => {
      window.clearTimeout(hintTimer);
      window.clearTimeout(watchdogTimer);
    };
  }, [checking]);

  async function logout(scope = 'local') {
    generationRef.current += 1;
    if (supabase) {
      try {
        const { error } = await withTimeout(
          supabase.auth.signOut({ scope: scope === 'global' ? 'global' : 'local' }),
          SIGN_OUT_TIMEOUT_MS,
          'Sign out timed out.',
        );
        if (error) {
          setMessage('Sign out failed. Try again.');
          return false;
        }
      } catch {
        setMessage('Sign out failed. Try again.');
        return false;
      }
    }
    identityRef.current = null;
    setAccount(null);
    setAdmin(false);
    setPage(false);
    setAccessBlocked(false);
    setChecking(false);
    setSlowCheck(false);
    return true;
  }

  async function escapeToSignIn() {
    generationRef.current += 1;
    if (supabase) {
      try {
        await withTimeout(
          supabase.auth.signOut({ scope: 'local' }),
          SIGN_OUT_TIMEOUT_MS,
          'Sign out timed out.',
        );
      } catch {
        // Still release the user to the sign-in screen if local sign-out stalls on browser locks.
      }
    }
    if (!aliveRef.current) return;
    identityRef.current = null;
    setAccount(null);
    setAdmin(false);
    setPage(false);
    setAccessBlocked(false);
    setChecking(false);
    setSlowCheck(false);
    setMode('login');
    setMessage('');
  }

  async function submit(e) {
    e.preventDefault();
    if (!supabase || busy) return;
    setBusy(true);
    setMessage('');
    try {
      let result;
      if (mode === 'signup') {
        if (!name.trim()) throw Error('Enter your full name.');
        if (password !== confirm) throw Error('Passwords do not match.');
        result = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: authRedirectUrl,
            data: { full_name: name.trim(), requested_role: signupRole(role) },
          },
        });
      } else if (mode === 'reset') {
        result = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: authRedirectUrl });
      } else if (mode === 'update') {
        result = await supabase.auth.updateUser({ password });
      } else {
        result = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      }
      if (result.error) throw result.error;
      setPassword('');
      setConfirm('');
      if (mode === 'signup') {
        setMessage('Check your email to verify your account, then return here to sign in. No administrator approval is needed.');
      }
      if (mode === 'reset') {
        setMessage('If an account exists, a reset link will arrive shortly.');
      }
      if (mode === 'update') {
        setMode('login');
        await logout();
        setMessage('Password updated. Sign in with your new password.');
      }
    } catch (err) {
      setMessage(
        mode === 'login'
          ? (err.code === 'email_not_confirmed'
            ? 'Verify your email using the confirmation link, then sign in. No administrator approval is required.'
            : 'Unable to sign in. Check your credentials and connection.')
          : err.message,
      );
    } finally {
      setBusy(false);
    }
  }

  const dev = import.meta.env.DEV && ['localhost', '127.0.0.1'].includes(location.hostname);

  if (checking) {
    return (
      <PcbSplashLoader
        label="Checking workspace access..."
        hint={slowCheck ? 'Still waiting for the workspace database to respond…' : undefined}
        actions={
          slowCheck ? (
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                className="rounded-lg border border-cyan-600/30 bg-white/90 px-3.5 py-1.5 text-xs font-semibold text-cyan-800 shadow-sm hover:bg-cyan-50"
                onClick={() => void verifyAccess({ userId: identityRef.current })}
              >
                Retry now
              </button>
              <button
                type="button"
                className="rounded-lg border border-slate-300 bg-white/90 px-3.5 py-1.5 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
                onClick={() => void escapeToSignIn()}
              >
                Back to sign in
              </button>
            </div>
          ) : undefined
        }
      />
    );
  }

  if (account) {
    return (
      <Suspense fallback={<PcbSplashLoader label="Loading..." />}>
        {page && admin ? (
          <Admin onBack={() => setPage(false)} />
        ) : (
          <div className="authenticated-workspace">
            {admin && (
              <div className="system-admin-bar bg-slate-900 text-white p-2 text-right">
                <button onClick={() => setPage(true)}>System administration</button>
              </div>
            )}
            <Workspace
              key={`${account.id}:${account.role}`}
              account={{ ...account, notification_prefs: account.notification_prefs || {} }}
              onSignOut={logout}
            />
          </div>
        )}
      </Suspense>
    );
  }

  return (
    <main className="auth-page">
      <aside className="auth-story">
        <video className="auth-story-video" src={circuitVideo} autoPlay loop muted playsInline aria-hidden="true" />
        <div className="auth-story-shade" aria-hidden="true" />
        <CircuitElectricityOverlay />
        <a className="auth-brand" href={import.meta.env.BASE_URL}>
          <SignalPulse />
          Hardware workspace
        </a>
        <div className="auth-story-content">
          <span className="auth-eyebrow">COMMUNICATION TEAM</span>
          <h1>
            Clear plans.
            <br />
            Connected teams.
          </h1>
          <p>Bring projects, products, and engineering tasks together in one focused workspace.</p>
        </div>
      </aside>
      <section className="auth-form-panel">
        <div className="auth-form-wrap">
          <span className="auth-eyebrow">YOUR TEAM. ONE WORKSPACE.</span>
          <h2>
            {mode === 'signup'
              ? 'Create your account'
              : mode === 'reset'
                ? 'Reset password'
                : mode === 'update'
                  ? 'New password'
                  : 'Welcome back'}
          </h2>
          <p className="auth-description">
            {mode === 'signup'
              ? 'Choose Member or Manager and create your account. No administrator approval needed.'
              : 'Sign in to your team workspace.'}
          </p>
          {dev && (
            <div className="auth-notice">
              Local development access
              <div className="flex gap-4 mt-3">
                {['manager', 'member'].map(devRole => (
                  <button
                    key={devRole}
                    onClick={() =>
                      setAccount({
                        id: devRole === 'manager' ? 'u-mohamed' : 'u-abdo',
                        name: devRole === 'manager' ? 'Mohamed' : 'Abdo',
                        email: devRole + '@demo.local',
                        role: devRole,
                        is_active: true,
                        initials: devRole === 'manager' ? 'MH' : 'AB',
                      })
                    }
                  >
                    Enter as {devRole}
                  </button>
                ))}
              </div>
            </div>
          )}
          {!supabase && <p className="auth-notice">Real accounts require a configured Supabase project.</p>}
          {accessBlocked && (
            <div role="alert" className="auth-error">
              <p>{message || 'The workspace database is temporarily unavailable.'}</p>
              <div className="mt-3 flex flex-wrap gap-3">
                <button
                  type="button"
                  className="rounded-md bg-rose-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-800"
                  onClick={() => void verifyAccess({ userId: identityRef.current })}
                >
                  Retry connection
                </button>
                <button
                  type="button"
                  className="rounded-md border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-800 hover:bg-rose-50"
                  onClick={() => void escapeToSignIn()}
                >
                  Sign out
                </button>
              </div>
            </div>
          )}
          <form onSubmit={submit}>
            {mode === 'signup' && (
              <label>
                Full name
                <input required autoComplete="name" value={name} onChange={e => setName(e.target.value)} />
              </label>
            )}
            {mode === 'signup' && (
              <label htmlFor="signup-role">
                Account role
                <select
                  id="signup-role"
                  name="role"
                  value={role}
                  onChange={e => setRole(e.target.value)}
                  disabled={busy}
                  className="w-full h-12 px-3 mt-2 border border-slate-300 rounded-lg bg-white text-sm"
                >
                  <option value="member">Member — work on assigned tasks</option>
                  <option value="manager">Manager — manage projects and team tasks</option>
                </select>
              </label>
            )}
            {mode !== 'update' && (
              <label>
                Work email
                <input required type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} />
              </label>
            )}
            {mode !== 'reset' && (
              <label>
                Password
                <input
                  required
                  type={showPassword ? 'text' : 'password'}
                  minLength={mode === 'login' ? undefined : 12}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword(!showPassword)}
                  className="mt-2 inline-flex gap-1 items-center text-sm"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}{' '}
                  {showPassword ? 'Hide password' : 'Show password'}
                </button>
              </label>
            )}
            {mode === 'signup' && (
              <label>
                Confirm password
                <input
                  required
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirm}
                  onChange={e => setConfirm(e.target.value)}
                />
              </label>
            )}
            {message && !accessBlocked && (
              <p role="status" className="auth-notice">
                {message}
              </p>
            )}
            <button disabled={busy || !supabase} className="auth-primary">
              {busy
                ? 'Please wait...'
                : mode === 'signup'
                  ? 'Create account'
                  : mode === 'reset'
                    ? 'Send reset link'
                    : mode === 'update'
                      ? 'Save password'
                      : 'Sign in'}
            </button>
          </form>
          <div className="flex justify-between mt-5">
            {(mode === 'login' ? ['signup', 'reset'] : ['login']).map(next => (
              <button
                key={next}
                disabled={busy}
                className="auth-link"
                onClick={() => {
                  setMode(next);
                  setShowPassword(false);
                  setMessage('');
                  setPassword('');
                  setConfirm('');
                }}
              >
                {next === 'signup' ? 'Create account' : next === 'reset' ? 'Forgot password?' : 'Back to sign in'}
              </button>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
