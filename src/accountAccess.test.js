import assert from 'node:assert/strict';
import { isTransientAccessError, loadWorkspaceAccess, resolveWorkspaceAccount, signupRole } from './accountAccess.js';
import { computeBackoffDelay, isTransientError } from './requestTimeout.js';

const user = { id: 'verified-user', email: 'member@example.com', user_metadata: { full_name: 'Test User' } };
assert.equal(resolveWorkspaceAccount(user, null).role, 'member');
assert.equal(resolveWorkspaceAccount({ ...user, user_metadata: { requested_role: 'manager' } }, null).role, 'manager');
for (const requested_role of ['admin', 'system_admin', '', null]) {
  assert.equal(resolveWorkspaceAccount({ ...user, user_metadata: { requested_role, role: 'manager', admin: true } }, null).role, 'member');
}
assert.equal(signupRole('manager'), 'manager');
assert.equal(signupRole('system_admin'), 'member');
for (const code of ['PGRST205', '42P01']) {
  assert.equal(resolveWorkspaceAccount(user, null, { code }).is_active, true);
}
for (const code of ['42501', 'PGRST116', 'NETWORK_ERROR']) {
  assert.throws(() => resolveWorkspaceAccount(user, null, { code }));
}
assert.throws(
  () => resolveWorkspaceAccount(user, null, { code: '57014', message: 'statement timeout' }),
  { code: 'ACCESS_TRANSIENT' },
);
assert.throws(
  () => resolveWorkspaceAccount(user, null, { status: 503, message: 'Service Unavailable' }),
  { code: 'ACCESS_TRANSIENT' },
);
const profile = { id: user.id, name: 'Managed user', role: 'member', is_active: true };
assert.equal(resolveWorkspaceAccount({ ...user, user_metadata: { requested_role: 'manager' } }, profile).role, 'member');
assert.equal(resolveWorkspaceAccount(user, { ...profile, role: 'manager' }).role, 'manager');
for (const badProfile of [{ ...profile, is_active: false }, { ...profile, is_active: null }, { ...profile, role: 'admin' }, { ...profile, id: 'someone-else' }]) {
  assert.throws(() => resolveWorkspaceAccount(user, badProfile));
}
assert.throws(() => resolveWorkspaceAccount(null, null));

function fakeClient({ authError = null, profileResult = { data: null, error: null }, adminResult = { data: null, error: { code: 'PGRST202' } } } = {}) {
  return {
    auth: { getUser: async () => ({ data: { user }, error: authError }) },
    from: () => ({ select: () => ({ eq: (column, id) => {
      assert.equal(column, 'id'); assert.equal(id, user.id);
      return { maybeSingle: async () => profileResult };
    } }) }),
    rpc: async name => { assert.equal(name, 'is_system_admin'); return adminResult; },
  };
}
const noAdmin = await loadWorkspaceAccess(fakeClient());
assert.equal(noAdmin.account.id, user.id);
assert.equal(noAdmin.systemAdmin, false);
assert.equal((await loadWorkspaceAccess(fakeClient({ adminResult: { data: true, error: null } }))).systemAdmin, true);
assert.equal((await loadWorkspaceAccess(fakeClient({ adminResult: { data: true, error: { code: '42501' } } }))).systemAdmin, false);
await assert.rejects(loadWorkspaceAccess(fakeClient({ authError: { message: 'Invalid session' } })));
await assert.rejects(loadWorkspaceAccess(fakeClient({ profileResult: { data: null, error: { code: '42501' } } })));

const hangingClient = ({ hangAuth = false, hangProfile = false, hangAdmin = false } = {}) => ({
  auth: {
    getUser: () => (hangAuth ? new Promise(() => {}) : Promise.resolve({ data: { user }, error: null })),
  },
  from: () => ({
    select: () => ({
      eq: (column, id) => {
        assert.equal(column, 'id'); assert.equal(id, user.id);
        return {
          maybeSingle: () => (hangProfile ? new Promise(() => {}) : Promise.resolve({ data: null, error: null })),
        };
      },
    }),
  }),
  rpc: () => (hangAdmin ? new Promise(() => {}) : Promise.resolve({ data: false, error: null })),
});

await assert.rejects(
  loadWorkspaceAccess(hangingClient({ hangAuth: true }), { timeoutMs: 40, retryDelayMs: 5 }),
  { code: 'ACCESS_TIMEOUT' },
);
await assert.rejects(
  loadWorkspaceAccess(hangingClient({ hangProfile: true }), { timeoutMs: 120, retryDelayMs: 5 }),
  { code: 'ACCESS_TIMEOUT' },
);
const timedOutAdmin = await loadWorkspaceAccess(hangingClient({ hangAdmin: true }), { timeoutMs: 80, retryDelayMs: 5 });
assert.equal(timedOutAdmin.account.id, user.id);
assert.equal(timedOutAdmin.systemAdmin, false);

// Single transient profile failure recovers via retry within the deadline.
let profileAttempts = 0;
const flakyClient = {
  auth: { getUser: async () => ({ data: { user }, error: null }) },
  from: () => ({
    select: () => ({
      eq: () => ({
        maybeSingle: async () => {
          profileAttempts += 1;
          if (profileAttempts === 1) {
            return { data: null, error: { status: 503, message: 'Service temporarily unavailable' } };
          }
          return { data: profile, error: null };
        },
      }),
    }),
  }),
  rpc: async () => ({ data: false, error: null }),
};
const recovered = await loadWorkspaceAccess(flakyClient, { timeoutMs: 500, retryDelayMs: 10 });
assert.equal(profileAttempts, 2);
assert.equal(recovered.account.name, 'Managed user');

// Non-transient authorization failure must never retry.
let deniedAttempts = 0;
const deniedClient = {
  auth: { getUser: async () => ({ data: { user }, error: null }) },
  from: () => ({
    select: () => ({
      eq: () => ({
        maybeSingle: async () => {
          deniedAttempts += 1;
          return { data: null, error: { code: '42501', message: 'permission denied' } };
        },
      }),
    }),
  }),
  rpc: async () => ({ data: true, error: null }),
};
await assert.rejects(loadWorkspaceAccess(deniedClient, { timeoutMs: 500, retryDelayMs: 10 }));
assert.equal(deniedAttempts, 1);

// Transient classification & backoff math.
assert.equal(isTransientAccessError({ code: 'ACCESS_TIMEOUT' }), true);
assert.equal(isTransientError({ message: 'Failed to fetch' }), true);
assert.equal(isTransientError({ code: '42501', message: 'permission denied' }), false);
assert.equal(computeBackoffDelay(5000, 0, 60000), 5000);
assert.equal(computeBackoffDelay(5000, 1, 60000), 10000);
assert.equal(computeBackoffDelay(5000, 4, 60000), 60000);
assert.equal(computeBackoffDelay(5000, 10, 60000), 60000);

console.log('Open registration and administrator isolation checks passed');
