/**
 * Security Rules Verification Suite (Adversarial Dirty Dozen Scenarios)
 * Documents expected PERMISSION_DENIED outcomes against firestore.rules.
 */
export const DIRTY_DOZEN_CASES = [
  { id: 1, name: 'Unauthenticated read on /products/p1', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Unverified email spoofing bootstrap admin', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Staff without products_pricing reading /product_internal_prices/p1', expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Staff self-escalating permissions in /staff_accounts/{uid}', expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Staff creating /admins/{uid} with isPrimary=true', expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Shadow field isVerified injected into /fresh_suppliers/s1', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Oversized/invalid docId (>128 chars) on /products/{id}', expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'String > 1000 chars in /procurement_batches/b1.qualityNotes', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Forged client timestamp createdAt != request.time', expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Mutating immutable createdAt or createdBy on update', expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Unbounded items list (>30) on /sales_quotes/q1', expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Revoked previous Primary Admin reading /system_config/governance', expected: 'PERMISSION_DENIED' },
] as const;
