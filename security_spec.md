# Security Specification — Multi Notes

## Data Invariants
1. **Strict Ownership Isolation**: A user can only read, list, create, update, or delete their own `/users/{userId}` profile and `/users/{userId}/notes/{noteId}` documents.
2. **Email Verification Mandate**: All authenticated reads and writes require `request.auth != null && request.auth.token.email_verified == true`.
3. **Path & Identity Consistency**:
   - `userId` and `noteId` path variables must pass `isValidId()` (`^[a-zA-Z0-9_\-]+$`, length 1–128).
   - For notes, `incoming().ownerId == userId` and `incoming().ownerId == request.auth.uid`, and `incoming().id == noteId`.
   - For user profiles, `incoming().uid == userId` and `incoming().uid == request.auth.uid`.
4. **Master Gate**: Every write to `/users/{userId}/notes/{noteId}` verifies that the parent `/users/{userId}` document exists (or `existsAfter` when created in the same batch).
5. **Immutable Fields**: `uid`, `ownerId`, `id`, and `createdAt` can never be mutated after creation.
6. **Temporal Integrity**: `createdAt` on create and `updatedAt` on create/update must equal `request.time`.
7. **Volumetric & Schema Guardrails**: Exact key allowlisting (`hasAll` + `hasOnly` on create; `affectedKeys().hasOnly(...)` on update), strict type checks, and `.size()` bounds on every string and array.

## The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Write**: Create a note with `request.auth == null` -> `PERMISSION_DENIED`.
2. **Unverified Email Spoof**: Create/update a note with `request.auth.token.email_verified == false` -> `PERMISSION_DENIED`.
3. **Cross-Tenant Read/List**: User A attempts `get` or `list` on `/users/userB/notes` -> `PERMISSION_DENIED`.
4. **Cross-Tenant Profile PII Leak**: User A attempts `get` on `/users/userB` -> `PERMISSION_DENIED`.
5. **Identity Spoofing in Payload**: User A creates `/users/userA/notes/n1` with `ownerId: "userB"` -> `PERMISSION_DENIED`.
6. **Shadow / Ghost Field Injection**: User A creates a note with an extra `isAdmin: true` or `role: "admin"` field -> `PERMISSION_DENIED`.
7. **Path ID Poisoning**: User A attempts to create a note with `noteId` containing `../` or >128 chars -> `PERMISSION_DENIED`.
8. **Client-Forged Timestamp**: User A creates or updates a note with `createdAt` or `updatedAt` set to a past/future Date instead of `request.time` -> `PERMISSION_DENIED`.
9. **Immutable Field Mutation**: User A updates a note attempting to change `createdAt`, `id`, or `ownerId` -> `PERMISSION_DENIED`.
10. **Oversized String Exhaustion**: User A sends a `title` > 300 chars or `content` > 200,000 chars -> `PERMISSION_DENIED`.
11. **Malicious Video URL Injection**: User A sets `video` to `"javascript:alert(1)"` or non-YouTube URL -> `PERMISSION_DENIED`.
12. **Unbounded File Array**: User A uploads > 10 items in `files` or a non-object element in `files[0]` -> `PERMISSION_DENIED`.
