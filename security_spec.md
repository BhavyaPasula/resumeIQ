# HireWise AI — Firestore Security Specification

## Data Invariants
1. Every document in `users`, `jobs`, `candidates`, and `screenings` belongs strictly to one authenticated, email-verified user (`ownerId == request.auth.uid`, or `uid == request.auth.uid` for `users`).
2. `users/{userId}` contains recruiter email (PII) and is strictly readable and writable only by `request.auth.uid == userId`. No blanket `list` is allowed.
3. A `CandidateProfile` cannot be created unless `jobs/{jobId}` exists and `jobs/{jobId}.ownerId == request.auth.uid`.
4. A `ScreeningResult` cannot be created unless both `jobs/{jobId}` and `candidates/{candidateId}` exist and belong to `request.auth.uid`.
5. `ScreeningResult` records are immutable audit artifacts after creation (only the owner can delete them; client updates are denied).
6. Archived `JobDescription` documents cannot be modified except by deletion.
7. All timestamps (`createdAt`, `updatedAt`) must match `request.time`.

## Adversarial Test Payloads ("Dirty Dozen")
1. **Unauthenticated read on `/jobs`**: Must return `PERMISSION_DENIED`.
2. **Unverified email write on `/jobs/job-1`**: Token with `email_verified: false` must return `PERMISSION_DENIED`.
3. **Cross-tenant read on `/candidates/cand-other`**: Non-owner reading candidate PII (`email`, `phone`) must return `PERMISSION_DENIED`.
4. **Owner spoofing on `/jobs/job-spoof`**: `ownerId` set to another UID on create must return `PERMISSION_DENIED`.
5. **Shadow field injection on `/jobs/job-shadow`**: Extra `isVerified: true` field must return `PERMISSION_DENIED` via `hasOnly()`.
6. **ID poisoning on `/jobs/` + 200-char ID**: Must return `PERMISSION_DENIED` via `isValidId()`.
7. **Orphaned candidate on `/candidates/cand-orphan`**: References nonexistent `jobId` — must return `PERMISSION_DENIED` via `exists()`/`get()`.
8. **Cross-tenant candidate link on `/candidates/cand-link`**: References another user's `jobId` — must return `PERMISSION_DENIED`.
9. **Oversized string injection**: `description` > 10,000 chars or `rawTextExcerpt` > 6,000 chars — must return `PERMISSION_DENIED`.
10. **Client-spoofed timestamp**: `createdAt` not equal to `request.time` — must return `PERMISSION_DENIED`.
11. **Mutating immutable screening record**: Update on `/screenings/scr-1` — must return `PERMISSION_DENIED`.
12. **Blanket list query without owner filter**: Querying `/jobs` without `where('ownerId', '==', uid)` — must return `PERMISSION_DENIED`.
