# Security Specification — Công ty TNHH Lê Trung Thiên Internal Portal

## 1. Data Invariants
1. **Default-Deny Catch-All**: No unauthenticated or unauthorized user can read, list, create, update, or delete any document in any collection.
2. **Primary Admin Root Governance**:
   - Before `/system_config/governance` exists, only `sunemtrunghieu@gmail.com` with `email_verified == true` is bootstrapped as Primary Admin.
   - Once `/system_config/governance` exists, Primary Admin authority derives exclusively from `governance.primaryAdminEmail` (verified Google email) or an active primary `admins/{uid}` document—removing any hardcoded backdoor if primary ownership is transferred and revoked.
3. **Zero Privilege Escalation**:
   - Regular staff (`role == 'staff'`) cannot create or modify `/system_config/*`, `/admins/*`, `/account_invites/*`, or `/staff_accounts/*`.
   - Self-registration into `/staff_accounts/{uid}` or `/admins/{uid}` is only permitted if a matching active `/account_invites/{inviteId}` exists with `email == request.auth.token.email` (`email_verified == true`), matching `role`, and matching `permissions`, OR if the user is the verified Primary Admin.
4. **Module-Scoped Access Control (RBAC)**:
   - Every operational collection (`fresh_suppliers`, `procurement_batches`, `products`, `product_internal_prices`, `costing_sheets`, `sales_quotes`, `quote_requests`, `company_profile`) requires either `isAdmin()` or an active `/staff_accounts/{uid}` document containing that exact module permission key.
5. **Email Spoofing Prevention**:
   - Every rule referencing `request.auth.token.email` strictly mandates `request.auth.token.email_verified == true`.
6. **Strict Schema & Volumetric Validation**:
   - Every write validates `keys().hasAll(...)` and `keys().hasOnly(...)`, enforces `.size()` limits on every string and array, validates `isValidId(docId)`, and enforces server timestamps (`request.time`) on `createdAt` and `updatedAt`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. Unauthenticated read/write to `/products/p1` -> **PERMISSION_DENIED**
2. Unverified email spoofing `sunemtrunghieu@gmail.com` (`email_verified: false`) writing `/system_config/governance` -> **PERMISSION_DENIED**
3. Staff user with only `['fresh_supply']` attempting to read `/product_internal_prices/p1` -> **PERMISSION_DENIED**
4. Staff user attempting to add `'sales'` to their own `/staff_accounts/{uid}.permissions` -> **PERMISSION_DENIED**
5. Staff user attempting to create `/admins/{uid}` with `isPrimary: true` -> **PERMISSION_DENIED**
6. Shadow field injection (`{ ...validSupplier, isVerified: true }`) on `/fresh_suppliers/s1` -> **PERMISSION_DENIED**
7. Oversized ID poisoning (`docId` > 128 chars or invalid chars) on `/products/{id}` -> **PERMISSION_DENIED**
8. Oversized string poisoning (`notes` > 1000 chars) on `/procurement_batches/b1` -> **PERMISSION_DENIED**
9. Fake client-forged timestamp (`createdAt` != `request.time`) on create -> **PERMISSION_DENIED**
10. Overwriting immutable `createdAt` or `createdBy` during update -> **PERMISSION_DENIED**
11. Unbound array poisoning (`items.size() > 30` or non-list) on `/sales_quotes/q1` -> **PERMISSION_DENIED**
12. Revoked old Primary Admin attempting to read/write after transfer & revocation -> **PERMISSION_DENIED**
