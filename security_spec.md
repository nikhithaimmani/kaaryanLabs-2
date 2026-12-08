# Security Specification — University ERP Main Gate Security

## 1. Data Invariants
1. **Verified Identity**: No anonymous or unverified-email accounts can read or write any operational ERP collection.
2. **No Self-Assigned Privilege Escalation**: Newly registered users cannot assign themselves `super_admin`, `security_admin`, `security_guard`, or `faculty_approver` roles; only the bootstrapped Super Admin (`nikhithaimmani07@gmail.com`) or an existing `super_admin` can promote or assign roles.
3. **PII Isolation**: User email and phone numbers live under `/users/{userId}/private/{docId}` and are strictly restricted to the profile owner or `super_admin`.
4. **Immutable Audit Trail**: `audit_logs` supports creation by authorized ERP staff only; `update` and `delete` are permanently denied.
5. **Temporal & Creator Integrity**: Every document write validates `createdByUid == request.auth.uid` on creation, immutability of `createdByUid` and `createdAt` on updates, and `request.time` server timestamp equality.
6. **Terminal State Locking**: Visitor passes (`Checked Out`, `Rejected`, `Expired`), Student Gate Passes (`Returned`, `Rejected`, `Expired`), Vehicles (`Exited`), and Incidents (`Closed`) cannot be mutated by guards or faculty after reaching terminal states unless overridden by `super_admin`.
7. **Department-Scoped Faculty Access**: `faculty_approver` users can only approve/reject visitor passes and student gate passes belonging to their assigned department.

## 2. The "Dirty Dozen" Attack Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated `get` or `list` on `/visitors`.
2. Unverified email (`email_verified: false`) attempting to read `/visitors` or create `/users/{uid}`.
3. Privilege escalation: User creating `/users/{uid}` with `role: "super_admin"` when not bootstrapped admin.
4. Shadow update: User updating `/users/{uid}` with extra field `isAdmin: true`.
5. PII leak: `security_guard` attempting `get` on `/users/{otherUid}/private/contact`.
6. Resource poisoning: Creating `/visitors/a..1500chars` (path ID > 128 chars or invalid characters).
7. Timestamp spoofing: Creating `/visitors/{id}` with client-forged `createdAt` instead of `request.time`.
8. Creator spoofing: Creating `/incidents/{id}` with `createdByUid` set to another user's UID.
9. Audit log tampering: Attempting `update` or `delete` on `/audit_logs/{logId}`.
10. Terminal state bypass: `security_guard` attempting to reopen a `Checked Out` visitor pass back to `Checked In`.
11. Cross-department approval: `faculty_approver` in `Physics` attempting to approve a visitor request for `Computer Science`.
12. Ghost field injection: Updating `/student_gate_passes/{id}` with an undeclared field `bypassSecurity: true`.
