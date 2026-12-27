import { isTransientError, withTimeout } from './requestTimeout.js';

const workspaceRoles = new Set(['member', 'manager', 'viewer']);
const missingProfileTable = new Set(['PGRST205', '42P01']);
const DEFAULT_ACCESS_TIMEOUT_MS = 12000;
const DEFAULT_FIRST_ATTEMPT_MAX_MS = 8000;
const DEFAULT_RETRY_DELAY_MS = 400;

export function isTransientAccessError(error) {
  return isTransientError(error);
}

function wait(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function toTransientProfileError(profileError) {
  const error = new Error('The workspace database is temporarily unavailable. Please try again in a moment.');
  error.code = 'ACCESS_TRANSIENT';
  error.cause = profileError;
  return error;
}

// Registration is intentionally open to the workspace roles. Neither role
// grants system-administrator access, which is checked separately on the server.
export function signupRole(value) {
  return workspaceRoles.has(value) ? value : 'member';
}

export function resolveWorkspaceAccount(user, profile, profileError = null) {
  if (!user?.id) throw new Error('Your session expired. Please sign in again.');
  if (profileError && !missingProfileTable.has(profileError.code)) {
    if (isTransientError(profileError)) {
      throw toTransientProfileError(profileError);
    }
    throw new Error('Unable to load your workspace settings. Please try again.');
  }
  if (profile && (profile.id !== user.id || !workspaceRoles.has(profile.role))) {
    throw new Error('Your workspace profile is invalid. Contact the system administrator.');
  }
  if (profile && profile.is_active !== true) {
    throw new Error('This account has been disabled. Contact the system administrator.');
  }

  const metadata = user.user_metadata || {};
  const rawName = profile?.name || metadata.full_name;
  const name = (typeof rawName === 'string' && rawName.trim())
    ? rawName.trim().slice(0, 100)
    : (user.email?.split('@')[0] || 'Team member');

  return {
    ...profile,
    id: user.id,
    email: user.email || '',
    name,
    // Once a database profile exists it is authoritative. Before that setup,
    // the verified account's explicit public role choice opens the sample app.
    role: profile?.role || signupRole(metadata.requested_role),
    is_active: true,
    color: profile?.color || 'bg-indigo-600',
    initials: profile?.initials || name.split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase(),
    notification_prefs: profile?.notification_prefs || {},
  };
}

async function fetchProfileWithRetry(client, userId, deadline, retryDelayMs) {
  const remaining = () => Math.max(1, deadline - Date.now());
  const attempt = (budgetMs) =>
    withTimeout(
      client
        .from('users')
        .select('id,name,email,role,is_active,color,initials,notification_prefs')
        .eq('id', userId)
        .maybeSingle(),
      budgetMs,
      'The workspace database is taking too long to respond. Please try again in a moment.',
      'ACCESS_TIMEOUT',
    );

  const firstBudget = Math.min(remaining(), Math.max(1, Math.min(DEFAULT_FIRST_ATTEMPT_MAX_MS, Math.ceil(remaining() * 0.67))));
  try {
    const result = await attempt(firstBudget);
    if (result?.error && !missingProfileTable.has(result.error.code) && isTransientError(result.error) && remaining() > retryDelayMs + 50) {
      await wait(retryDelayMs);
      return await attempt(remaining());
    }
    return result;
  } catch (error) {
    if (!isTransientError(error) || remaining() <= retryDelayMs + 50) {
      throw error;
    }
    await wait(retryDelayMs);
    return await attempt(remaining());
  }
}

async function fetchSystemAdmin(client, deadline) {
  try {
    const result = await withTimeout(
      client.rpc('is_system_admin'),
      Math.max(1, deadline - Date.now()),
      'Timed out checking administrator access.',
      'ACCESS_TIMEOUT',
    );
    return !result.error && result.data === true;
  } catch {
    // Unavailable administration setup never promotes a self-registered user.
    return false;
  }
}

export async function loadWorkspaceAccess(
  client,
  { timeoutMs = DEFAULT_ACCESS_TIMEOUT_MS, retryDelayMs = DEFAULT_RETRY_DELAY_MS } = {},
) {
  const deadline = Date.now() + Math.max(1, timeoutMs);
  const { data: verified, error } = await withTimeout(
    client.auth.getUser(),
    Math.max(1, deadline - Date.now()),
    'Unable to reach the workspace authentication service. Please try again in a moment.',
    'ACCESS_TIMEOUT',
  );
  if (error || !verified?.user) throw new Error('Your session expired. Please sign in again.');

  const effectiveRetryDelay = Math.min(retryDelayMs, Math.max(0, Math.floor(timeoutMs * 0.1)));
  const [profileResponse, systemAdmin] = await Promise.all([
    fetchProfileWithRetry(client, verified.user.id, deadline, effectiveRetryDelay),
    fetchSystemAdmin(client, deadline),
  ]);
  const { data: profile, error: profileError } = profileResponse || { data: null, error: null };
  const account = resolveWorkspaceAccount(verified.user, profile, profileError);
  return { account, systemAdmin };
}
