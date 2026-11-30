/**
 * Security Rules Specification & Dirty Dozen Payload Assertions
 * For use with @firebase/rules-unit-testing against Firestore Emulator.
 */
export interface DirtyDozenCase {
  name: string;
  actorUid: string | null;
  emailVerified: boolean;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_TESTS: DirtyDozenCase[] = [
  {
    name: '1. Unauthenticated Write',
    actorUid: null,
    emailVerified: false,
    operation: 'create',
    path: 'users/userA/notes/note1',
    payload: { id: 'note1', ownerId: 'userA', title: 'Hijack' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '2. Unverified Email Spoof',
    actorUid: 'userA',
    emailVerified: false,
    operation: 'create',
    path: 'users/userA/notes/note1',
    payload: { id: 'note1', ownerId: 'userA', title: 'Unverified' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '3. Cross-Tenant Notes List',
    actorUid: 'userA',
    emailVerified: true,
    operation: 'list',
    path: 'users/userB/notes',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '4. Cross-Tenant Profile PII Leak',
    actorUid: 'userA',
    emailVerified: true,
    operation: 'get',
    path: 'users/userB',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '5. Identity Spoofing in Payload',
    actorUid: 'userA',
    emailVerified: true,
    operation: 'create',
    path: 'users/userA/notes/note1',
    payload: { id: 'note1', ownerId: 'userB', title: 'Spoofed' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '6. Shadow / Ghost Field Injection',
    actorUid: 'userA',
    emailVerified: true,
    operation: 'create',
    path: 'users/userA/notes/note1',
    payload: { id: 'note1', ownerId: 'userA', isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '7. Path ID Poisoning',
    actorUid: 'userA',
    emailVerified: true,
    operation: 'create',
    path: 'users/userA/notes/bad.id$123',
    payload: { id: 'bad.id$123', ownerId: 'userA' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '8. Client-Forged Timestamp',
    actorUid: 'userA',
    emailVerified: true,
    operation: 'create',
    path: 'users/userA/notes/note1',
    payload: { id: 'note1', ownerId: 'userA', createdAt: new Date(0), updatedAt: new Date(0) },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '9. Immutable Field Mutation',
    actorUid: 'userA',
    emailVerified: true,
    operation: 'update',
    path: 'users/userA/notes/note1',
    payload: { ownerId: 'userB' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '10. Oversized String Exhaustion',
    actorUid: 'userA',
    emailVerified: true,
    operation: 'create',
    path: 'users/userA/notes/note1',
    payload: { id: 'note1', ownerId: 'userA', title: 'x'.repeat(301) },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '11. Malicious Video URL Injection',
    actorUid: 'userA',
    emailVerified: true,
    operation: 'create',
    path: 'users/userA/notes/note1',
    payload: { id: 'note1', ownerId: 'userA', video: 'javascript:alert(1)' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '12. Unbounded File Array',
    actorUid: 'userA',
    emailVerified: true,
    operation: 'create',
    path: 'users/userA/notes/note1',
    payload: { id: 'note1', ownerId: 'userA', files: new Array(11).fill({ name: 'a', type: 't', size: 1, data: '' }) },
    expected: 'PERMISSION_DENIED',
  },
];
