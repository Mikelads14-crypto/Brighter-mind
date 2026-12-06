// Dirty Dozen Security Verification Matrix (reference suite for Firestore Rules Emulator)
export const DIRTY_DOZEN_CASES = [
  { name: 'Unauthenticated user read', path: 'users/userA', op: 'get', expected: 'PERMISSION_DENIED' },
  { name: 'Cross-user profile read', path: 'users/userB', op: 'get', authUid: 'userA', expected: 'PERMISSION_DENIED' },
  { name: 'Unverified email write', path: 'users/userA', op: 'create', emailVerified: false, expected: 'PERMISSION_DENIED' },
  { name: 'Identity spoofing uid mismatch', path: 'users/userA', op: 'create', payloadUid: 'userB', expected: 'PERMISSION_DENIED' },
  { name: 'Shadow field isAdmin injection', path: 'users/userA', op: 'create', extraField: { isAdmin: true }, expected: 'PERMISSION_DENIED' },
  { name: 'Negative coins balance', path: 'users/userA', op: 'update', payload: { coins: -500 }, expected: 'PERMISSION_DENIED' },
  { name: 'Invalid activeTheme value', path: 'users/userA', op: 'update', payload: { activeTheme: 'hacked' }, expected: 'PERMISSION_DENIED' },
  { name: 'Forged createdAt timestamp', path: 'users/userA', op: 'create', forgedTime: true, expected: 'PERMISSION_DENIED' },
  { name: 'Immutable uid mutation', path: 'users/userA', op: 'update', payload: { uid: 'userB' }, expected: 'PERMISSION_DENIED' },
  { name: 'Orphaned progress write without parent user', path: 'users/ghost/progress/p1', op: 'create', expected: 'PERMISSION_DENIED' },
  { name: 'Oversized 500-char displayName', path: 'leaderboard/userA', op: 'create', expected: 'PERMISSION_DENIED' },
  { name: 'Private leaderboard list query', path: 'leaderboard', op: 'list', filterPublic: false, expected: 'PERMISSION_DENIED' },
] as const;
