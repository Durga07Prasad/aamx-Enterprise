import type { Role } from './roles';

/**
 * DEVELOPMENT ONLY — accounts for the mock auth service.
 *
 * These exist so the UI can be demoed without a backend. On first run they
 * are copied into the account registry (accountStore.ts) as approved
 * accounts, with the passwords salted and hashed. The real API must own
 * users and password hashes; delete this file when it is connected.
 * The demo credentials are listed in README.md (not shown anywhere in the UI).
 */
export interface MockAccount {
  id: string;
  employeeId: string;
  name: string;
  email: string;
  mobile: string;
  role: Role;
  password: string;
}

export const MOCK_ACCOUNTS: MockAccount[] = [
  {
    id: 'usr_001',
    employeeId: 'Amx-E-001',
    name: 'Thosif Pasha',
    email: 'superadmin@aamx.in',
    mobile: '+91 90000 00001',
    role: 'super_admin',
    password: 'Mango@Super1',
  },
  {
    id: 'usr_002',
    employeeId: 'Amx-E-002',
    name: 'Ravi Kumar',
    email: 'admin@aamx.in',
    mobile: '+91 90000 00002',
    role: 'admin',
    password: 'Mango@Admin1',
  },
  {
    id: 'usr_003',
    employeeId: 'Amx-E-003',
    name: 'Ayesha Khan',
    email: 'staff@aamx.in',
    mobile: '+91 90000 00003',
    role: 'user',
    password: 'Mango@Staff1',
  },
];
