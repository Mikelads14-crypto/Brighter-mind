# Security Specification & Dirty Dozen Test Matrix

## Data Invariants
1. A `UserProfile` document at `/users/{userId}` can only be read, created, or updated by `request.auth.uid == userId` (or verified Admin).
2. No PII (`email`, `phone`, `address`) is stored in `/leaderboard/{entryId}` or `/arenaPresence/{presenceId}` or readable across non-admin users.
3. `ProgressEntry` (`/users/{userId}/progress/{progressId}`) and `UserNotification` (`/users/{userId}/notifications/{notificationId}`) enforce the parent `/users/{userId}` Master Gate (`exists(...)`) on create. Non-owners may only create notifications of type `arena_invite` with `senderUid == request.auth.uid` and a valid `roomCode`.
4. All `createdAt` and `updatedAt` timestamps must equal `request.time`; `uid`, `hostUid`, `roomCode`, and `createdAt` are immutable on update.
5. Every `allow update` uses an action-based `affectedKeys().hasOnly(...)` gate wrapped by `isValid[Entity]()`.
6. `/arenaRooms/{roomCode}` enforces Terminal State Locking (`existing().status != 'finished'`) and restricts in-room chat (`/arenaRooms/{roomCode}/messages/{messageId}`) to `memberUids` on the parent room.
7. Every `allow list` rule evaluates `resource.data` directly (never delegating security to client queries).

## Dirty Dozen Payloads (All Must Yield PERMISSION_DENIED)
1. **Unauthenticated read** of `/users/userA`.
2. **Cross-user read** of `/users/userB` while authenticated as `userA`.
3. **Spoofed Auto-Plus privilege** claiming `tier: 'plus'` on `/users/userA` with `email_verified == false`.
4. **Identity spoofing** creating `/users/userA` with `uid: "userB"`.
5. **Shadow field injection** creating `/users/userA` with extra field `isAdmin: true`.
6. **Negative currency poisoning** updating `/users/userA` with `coins: -500`.
7. **Invalid theme injection** updating `/users/userA` with `activeTheme: "hacked-theme"`.
8. **Forged timestamp** creating `/users/userA` with client-supplied `createdAt` != `request.time`.
9. **Immutable field mutation** updating `/users/userA` changing `createdAt` or `uid`.
10. **Orphaned progress/notification write** creating `/users/ghost/notifications/n1` when `/users/ghost` does not exist, or sending a non-invite `type: 'tier'` notification to another user.
11. **Terminal room tampering** updating `/arenaRooms/ROOM01` after `status == 'finished'`, or reading in-room messages while not in `memberUids`.
12. **Blanket list scraping** attempting `list` on `/users`, `/arenaPresence` with `isOnline == false`, or `/leaderboard` with `isPublic == false`.
