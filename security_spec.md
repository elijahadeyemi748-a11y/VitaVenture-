# Security Specification — NutriQuest

## 1. Data Invariants
1. **Strict Owner Isolation**: Every user profile (`/users/{userId}`) and all subcollections (`logs`, `foodEntries`, `weights`) can ONLY be read, listed, created, updated, or deleted by the authenticated owner whose `request.auth.uid == userId` and `request.auth.token.email_verified == true`.
2. **PII Isolation**: User email lives inside `/users/{userId}` which denies reads to any other user (`isOwner(userId)`).
3. **Strict Schema Enforcement**: Every write validates required & allowed keys (`hasAll` / `hasOnly`), data types, numeric ranges, string lengths, and ID regex patterns.
4. **Temporal Integrity**: `createdAt` must equal `request.time` on creation and cannot be changed on update; `updatedAt` must equal `request.time` on creation and update.
5. **Immutable Identity**: `uid` / `ownerId` and `date` cannot be reassigned after creation.
6. **Bounded Arrays**: `ownedAccessoryIds` and `unlockedAchievementIds` are bounded to `<= 100` items; `waterEvents` is bounded to `<= 30` items per day.
7. **List Query Enforcement**: All `allow list` rules explicitly enforce `isOwner(userId) && resource.data.ownerId == request.auth.uid`.

## 2. Dirty Dozen Malicious Payloads
1. Unauthenticated read of `/users/victim123` → DENIED.
2. Authenticated non-owner (`attacker`) reading `/users/victim123` (PII leak) → DENIED.
3. Authenticated user with `email_verified: false` writing `/users/attacker` → DENIED.
4. Creating a profile with mismatched `uid` (`uid: "victim123"` under `/users/attacker`) → DENIED.
5. Shadow update adding `isAdmin: true` to `/users/attacker` → DENIED (`hasOnly` rejects unknown key).
6. Creating a profile with `coins: -500` or `level: 999` → DENIED (range check).
7. Poisoning a document ID with a 300-character string or `$#@!` → DENIED (`isValidId`).
8. Spoofing `createdAt` or `updatedAt` with a client-supplied past timestamp → DENIED (`== request.time`).
9. Creating a `foodEntry` under `/users/attacker/foodEntries/abc` with `ownerId: "victim123"` → DENIED.
10. Updating `foodEntry.name` with a 5000-character string → DENIED (`size() <= 160`).
11. Injecting `waterEvents` with 50 elements into a `DailyLog` → DENIED (`size() <= 30`).
12. Deleting another user's `weight` entry under `/users/victim123/weights/w1` → DENIED.
