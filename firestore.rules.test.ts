/**
 * Girlsplanning Firestore Security Rules Verification Spec (Phase 0 TDD)
 * Documents and verifies the 12 adversarial "Dirty Dozen" assertions against firestore.rules.
 */

export interface SecurityAssertion {
  id: string;
  title: string;
  path: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED' | 'ALLOW';
  rationale: string;
}

export const DIRTY_DOZEN_ASSERTIONS: SecurityAssertion[] = [
  {
    id: 'DD-01',
    title: 'Cross-Tenant Read',
    path: '/users/userA/years/2026/goals/goal1',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    rationale: 'isOwner(userId) enforces request.auth.uid == userId.',
  },
  {
    id: 'DD-02',
    title: 'Cross-Tenant List',
    path: '/users/userA/years/2026/tasks',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    rationale: 'allow list checks isOwner(userId) && resource.data.ownerId == request.auth.uid.',
  },
  {
    id: 'DD-03',
    title: 'Identity Spoofing on Create',
    path: '/users/userA/years/2026/tasks/t1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'isValidTask checks incoming().ownerId == request.auth.uid.',
  },
  {
    id: 'DD-04',
    title: 'Unverified Email Write',
    path: '/users/userA/years/2026/goals/g1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'isVerifiedOwner(userId) requires request.auth.token.email_verified == true.',
  },
  {
    id: 'DD-05',
    title: 'Shadow / Ghost Field Injection',
    path: '/users/userA/years/2026/goals/g1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'incoming().keys().hasOnly(...) rejects unallowed keys.',
  },
  {
    id: 'DD-06',
    title: 'Privilege Escalation on Entitlements',
    path: '/users/userA',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    rationale: 'entitlements map is immutable by client updates and initialized to plan == "free".',
  },
  {
    id: 'DD-07',
    title: 'Timestamp Tampering',
    path: '/users/userA/years/2026/tasks/t1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'createdAt == request.time && updatedAt == request.time enforced.',
  },
  {
    id: 'DD-08',
    title: 'Immutable Field Mutation',
    path: '/users/userA/years/2026/tasks/t1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    rationale: 'affectedKeys().hasOnly(...) excludes id, ownerId, yearId, createdAt.',
  },
  {
    id: 'DD-09',
    title: 'Path ID Poisoning',
    path: '/users/userA/years/2026/goals/invalid$id',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'isValidId(goalId) enforces ^[a-zA-Z0-9_\\-]+$ and size <= 128.',
  },
  {
    id: 'DD-10',
    title: 'Value Exhaustion',
    path: '/users/userA/years/2026/journals/j1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'content.size() <= 10000 and tags.size() <= 10 enforced.',
  },
  {
    id: 'DD-11',
    title: 'Orphaned Subcollection Write',
    path: '/users/userA/years/missingYear/goals/g1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'Master Gate verifies exists(/users/$(userId)/years/$(yearId)).',
  },
  {
    id: 'DD-12',
    title: 'Type Poisoning',
    path: '/users/userA/years/2026/goals/g1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    rationale: 'isValidGoal validates completionPercentage is number/int within [0, 100].',
  },
];
