# Security Specification & Dirty Dozen Test Matrix

## Data Invariants
1. A `UserProfile` document at `/users/{userId}` can only be read, created, or updated by `request.auth.uid == userId` with a verified email token.
2. No PII (`email`, `phone`, `address`) is stored in `/leaderboard/{entryId}` or readable across users in `/users/{userId}`.
3. A `ProgressEntry` document under `/users/{userId}/progress/{progressId}` requires the parent `/users/{userId}` document to exist (Master Gate) and `uid == request.auth.uid`.
4. All `createdAt` and `updatedAt` timestamps must equal `request.time`; `uid` and `createdAt` are immutable on update.
5. Every `allow update` uses an action-based `affectedKeys().hasOnly(...)` gate wrapped by `isValid[Entity]()`.
6. Every `allow list` rule evaluates `resource.data` directly (never relying on client query filters alone).

## Dirty Dozen Payloads (All Must Yield PERMISSION_DENIED)
1. **Unauthenticated read** of `/users/userA`.
2. **Cross-user read** of `/users/userB` while authenticated as `userA`.
3. **Unverified email write** creating `/users/userA` with `email_verified == false`.
4. **Identity spoofing** creating `/users/userA` with `uid: "userB"`.
5. **Shadow field injection** creating `/users/userA` with extra field `isAdmin: true`.
6. **Negative currency poisoning** updating `/users/userA` with `coins: -500`.
7. **Invalid theme injection** updating `/users/userA` with `activeTheme: "hacked-theme"`.
8. **Forged timestamp** creating `/users/userA` with client-supplied `createdAt` != `request.time`.
9. **Immutable field mutation** updating `/users/userA` changing `createdAt` or `uid`.
10. **Orphaned progress write** creating `/users/userA/progress/p1` when `/users/userA` does not exist.
11. **Oversized string poisoning** creating `/leaderboard/userA` with 500-char `displayName`.
12. **Blanket list scraping** attempting `list` on `/users` or `/leaderboard` where `isPublic == false`.
