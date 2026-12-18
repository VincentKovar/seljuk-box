# Security Specification — Isfahan Archive Firestore Rules

## 1. Data Invariants
1. **Default Deny**: No unmatched document path is readable or writable.
2. **Admin Identity**: Admin privileges require `request.auth != null && request.auth.token.email_verified == true` AND either an entry in `/admins/{uid}` or the bootstrapped admin email (`vravok@gmail.com`).
3. **Chapter Integrity**: Only admins may create, edit, or delete `/chapters/{chapterId}`. Public reads/lists are allowed ONLY when `resource.data.published == true`. Both `targetCombo` and `initialCombo` must be arrays of exactly 4 valid dial objects (`outer`/`inner` integers 0–15).
4. **PII Isolation**: User email, displayName, and photoURL live strictly in `/users/{userId}/profile/info` and may only be read by the owner or an admin.
5. **Ownership & Progress Integrity**: `/users/{userId}/progress/{chapterId}` records require `incoming().userId == userId == request.auth.uid`, valid existing chapter ID, and strictly validated server timestamps (`request.time`).
6. **Immutable Analytics Log**: `/analytics_events/{eventId}` entries are append-only (`update` denied), omit PII, enforce `incoming().userId == request.auth.uid`, reference an existing chapter, and restrict global `list`/`get` strictly to admins.

## 2. The "Dirty Dozen" Attack Payloads (All Must Fail with PERMISSION_DENIED)
1. **Unauthenticated chapter create**: Anonymous POST to `/chapters/ch-hack`.
2. **Non-admin chapter mutation**: Signed-in non-admin tries to update `destinationUrl` on `/chapters/chapter-1`.
3. **Unverified admin email spoof**: Token `{ email: 'vravok@gmail.com', email_verified: false }` attempts chapter delete.
4. **Shadow/Ghost field injection on chapter**: Admin creates chapter with extra field `isVerified: true`.
5. **ID poisoning**: Document ID exceeding 128 chars or containing spaces/symbols `../../evil`.
6. **Cross-user progress read**: User A attempts `get` on `/users/userB/progress/chapter-1`.
7. **Cross-user PII leak**: User A attempts `get` on `/users/userB/profile/info`.
8. **Forged analytics userId**: User A creates `/analytics_events/e1` with `userId: 'userB'`.
9. **Client timestamp forgery**: User creates `/analytics_events/e2` with `createdAt` set to a past year instead of `request.time`.
10. **Non-admin global analytics scrape**: User A runs `list` on `/analytics_events` without scoping to `userId == userA`.
11. **Draft chapter leak**: Anonymous user queries `/chapters` including `published == false`.
12. **Value poisoning on progress**: User updates `bestMoves` to a string or negative number, or attempts to modify `createdAt`.
