# Girlsplanning Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Strict User Isolation (PII & Private Data)**: Every document under `/users/{userId}` and its subcollections (`years`, `goals`, `monthlyMilestones`, `tasks`, `habits`, `habitLogs`, `calendarEvents`, `visionBoards`, `journals`, `integrations`) is strictly readable and writable ONLY by the authenticated, email-verified user whose `request.auth.uid == userId`.
2. **Master Gate & Relational Integrity**: Every subcollection document must have `ownerId == userId` and `yearId == yearId` (for year-scoped collections), and its parent `/users/{userId}` (and `/users/{userId}/years/{yearId}` for year subcollections) must exist.
3. **Immutable Ownership & Timestamps**: `ownerId`, `id`, `yearId`, and `createdAt` are immutable after creation. `createdAt == request.time` on create; `updatedAt == request.time` on create and update.
4. **No Self-Elevated Entitlements**: Users cannot arbitrarily grant themselves paid/lifetime entitlements via client writes to `entitlements` (on create `entitlements.plan == 'free'`, and `entitlements` cannot be escalated on client update).
5. **Bounded Sizes & Anti-Ghost Fields**: Every string field has explicit `size()` limits, every list (`milestones`, `subtasks`, `items`, `tags`, `customDays`, `progressHistory`) has strict `size()` caps, and `keys().hasOnly(...)` / `affectedKeys().hasOnly(...)` block arbitrary ghost fields.
6. **Path ID Hardening**: All document IDs (`userId`, `yearId`, `goalId`, `taskId`, etc.) must satisfy `^[a-zA-Z0-9_\\-]+$` and length `<= 128`.

## 2. The "Dirty Dozen" Attack Payloads
1. **Cross-Tenant Read**: User B (`uid_b`) attempts `get(/users/uid_a/years/2026/goals/goal1)`. -> **DENIED**.
2. **Cross-Tenant List**: User B (`uid_b`) attempts `list(/users/uid_a/years/2026/tasks)` without matching `uid_a`. -> **DENIED**.
3. **Identity Spoofing on Create**: User A writes `/users/uid_a/years/2026/tasks/t1` with `ownerId: "uid_b"`. -> **DENIED**.
4. **Unverified Email Write**: User A with `email_verified: false` attempts to create a goal. -> **DENIED**.
5. **Shadow / Ghost Field Injection**: User A creates a goal with an extra field `isAdmin: true` or `bypass: 1`. -> **DENIED**.
6. **Privilege Escalation on User Entitlements**: User A creates or updates `/users/uid_a` setting `entitlements: { plan: "lifetime" }`. -> **DENIED**.
7. **Timestamp Tampering**: User A creates a task with backdated `createdAt` instead of `request.time`. -> **DENIED**.
8. **Immutable Field Mutation**: User A updates a task changing `ownerId` or `yearId` or `createdAt`. -> **DENIED**.
9. **Path ID Poisoning**: User A attempts to write `/users/uid_a/years/2026/goals/../../other` or a 500-char ID. -> **DENIED**.
10. **Value / Resource Exhaustion**: User A creates a journal entry with a 50,000-character `content` string or 100 `tags`. -> **DENIED**.
11. **Orphaned Subcollection Write**: User A writes `/users/uid_a/years/nonexistent/goals/g1` when parent year doc does not exist. -> **DENIED**.
12. **Type Poisoning**: User A updates `completionPercentage` on a goal to a string `"100%"` instead of a number. -> **DENIED**.
