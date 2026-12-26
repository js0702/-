# Security Specification — 덤프배차노트 (Dispatch Ledger)

## 1. Data Invariants
1. **Strict Ownership & PII Isolation**: Every `/dispatches/{dispatchId}` document contains phone numbers (`phone`) and site addresses (`siteAddress`). Only the verified authenticated owner (`request.auth.uid == resource.data.ownerId`) may `get`, `list`, `create`, `update`, or `delete` a document.
2. **Verified Identity**: All read and write operations require `request.auth != null && request.auth.token.email_verified == true`.
3. **Immutable Ownership & Creation Time**: `ownerId` and `createdAt` cannot be modified after creation.
4. **Server Timestamps**: `createdAt == request.time` on create; `updatedAt == request.time` on both create and update.
5. **Exact Schema Boundary**: No unexpected/shadow fields permitted on create (`hasAll` + `hasOnly`) or update (`affectedKeys().hasOnly(...)`).
6. **Size & Format Enforcement**: Every string field enforces `minLength` / `maxLength` matching `firebase-blueprint.json`, `date` matches `^\d{4}-\d{2}-\d{2}$`, `ownerId` and `{dispatchId}` match `^[a-zA-Z0-9_\-]+$` (<= 128 chars), and `amount` is a non-negative integer bounded by `1000000000`.

## 2. The "Dirty Dozen" Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated Create**: Create `/dispatches/disp_01` with `auth = null`.
2. **Unverified Email Create**: Create with `email_verified = false`.
3. **Identity Spoofing**: User A creates with `ownerId: "user_B"`.
4. **Shadow Field Injection (Create)**: Valid payload plus `isAdmin: true`.
5. **Shadow Field Injection (Update)**: Valid update plus `verified: true`.
6. **Cross-Tenant Get / PII Leak**: User B calls `get` on User A's `/dispatches/disp_01`.
7. **Cross-Tenant List Query**: User B executes unbounded `list` query on `/dispatches`.
8. **ID Poisoning**: Create `/dispatches/${"a".repeat(200)}` or `/dispatches/bad$id`.
9. **String Overflow (Denial of Wallet)**: Create with `notes` of length 301 or `company` of length 81.
10. **Invalid Date Format**: Create with `date: "2026/12/24"`.
11. **Value Poisoning (Amount)**: Update `amount` to `-5000` or `"100000"` or `1000000001`.
12. **Client Timestamp Forgery / Immutable Field Mutation**: Create with client `createdAt` != `request.time`, or update modifying `ownerId` or `createdAt`.
