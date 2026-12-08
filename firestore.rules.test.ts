// Dirty Dozen Security Verification Matrix (reference suite for Firestore Rules Emulator)
export const DIRTY_DOZEN_CASES = [
  { name: 'Unauthenticated user read', path: 'users/userA', op: 'get', expected: 'PERMISSION_DENIED' },
  { name: 'Cross-user profile read', path: 'users/userB', op: 'get', authUid: 'userA', expected: 'PERMISSION_DENIED' },
  { name: 'Spoofed Plus privilege with unverified email', path: 'users/userA', op: 'create', emailVerified: false, tier: 'plus', expected: 'PERMISSION_DENIED' },
  { name: 'Identity spoofing uid mismatch', path: 'users/userA', op: 'create', payloadUid: 'userB', expected: 'PERMISSION_DENIED' },
  { name: 'Shadow field isAdmin injection', path: 'users/userA', op: 'create', extraField: { isAdmin: true }, expected: 'PERMISSION_DENIED' },
  { name: 'Negative coins balance', path: 'users/userA', op: 'update', payload: { coins: -500 }, expected: 'PERMISSION_DENIED' },
  { name: 'Invalid activeTheme value', path: 'users/userA', op: 'update', payload: { activeTheme: 'hacked' }, expected: 'PERMISSION_DENIED' },
  { name: 'Forged createdAt timestamp', path: 'users/userA', op: 'create', forgedTime: true, expected: 'PERMISSION_DENIED' },
  { name: 'Immutable uid mutation', path: 'users/userA', op: 'update', payload: { uid: 'userB' }, expected: 'PERMISSION_DENIED' },
  { name: 'Cross-user non-invite notification creation', path: 'users/userB/notifications/n1', op: 'create', authUid: 'userA', type: 'tier', expected: 'PERMISSION_DENIED' },
  { name: 'Terminal finished ArenaRoom mutation', path: 'arenaRooms/ROOM01', op: 'update', existingStatus: 'finished', payload: { winnerName: 'attacker' }, expected: 'PERMISSION_DENIED' },
  { name: 'In-room message list by non-member', path: 'arenaRooms/ROOM01/messages', op: 'list', authUid: 'outsider', expected: 'PERMISSION_DENIED' },
] as const;
