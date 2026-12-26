/**
 * Security rules verification checklist for /dispatches/{dispatchId}.
 * Documents the 12 adversarial payloads from security_spec.md and validates
 * client-side rule invariants against the exact same constraints.
 */
export interface DirtyPayloadCase {
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  description: string;
}

export const DIRTY_DOZEN_CASES: DirtyPayloadCase[] = [
  {
    name: 'unauthenticated_create',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Create /dispatches/disp_01 with auth = null',
  },
  {
    name: 'unverified_email_create',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Create with email_verified = false',
  },
  {
    name: 'identity_spoofing',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'User A creates with ownerId: "user_B"',
  },
  {
    name: 'shadow_field_create',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Valid payload plus unexpected isAdmin: true field',
  },
  {
    name: 'shadow_field_update',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    description: 'Valid update plus unexpected verified: true field',
  },
  {
    name: 'cross_tenant_get',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    description: 'User B calls get on User A dispatch record',
  },
  {
    name: 'cross_tenant_list',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    description: 'User B lists /dispatches without ownerId scope',
  },
  {
    name: 'id_poisoning',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Create with doc ID length > 128 or invalid chars',
  },
  {
    name: 'string_overflow',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Create with notes length 301 or company length 81',
  },
  {
    name: 'invalid_date_format',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Create with date "2026/12/24" instead of YYYY-MM-DD',
  },
  {
    name: 'value_poisoning_amount',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    description: 'Update amount to -5000, string, or > 1,000,000,000',
  },
  {
    name: 'timestamp_or_owner_tamper',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    description: 'Modify immutable ownerId or createdAt, or forge updatedAt',
  },
];
