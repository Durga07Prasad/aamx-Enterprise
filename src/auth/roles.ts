export type Role = 'super_admin' | 'admin' | 'user';

export const ROLES: Role[] = ['super_admin', 'admin', 'user'];

/** Admins and the Super Admin change records; the database enforces the same. */
export const canEditRecords = (role: Role) => role === 'super_admin' || role === 'admin';

/** Only the Super Admin removes records. */
export const canDeleteRecords = (role: Role) => role === 'super_admin';

/** Each role's home dashboard. */
export const ROLE_HOME: Record<Role, string> = {
  super_admin: '/super-admin',
  admin: '/admin',
  user: '/dashboard',
};

export interface RoleMeta {
  /** Short label on the role selector. */
  label: string;
  /** Badge text in the app shell. */
  badge: string;
  /** Accent used for borders, pills and icons. */
  accent: string;
  /** Accent for text — darker, ≥ 4.5:1 on cream. */
  accentText: string;
  /** Very soft tint for backgrounds. */
  tint: string;
}

export const ROLE_META: Record<Role, RoleMeta> = {
  super_admin: {
    label: 'Super Admin',
    badge: 'Super Admin',
    accent: '#C9A24B',
    accentText: '#7A5C14',
    tint: 'rgba(201, 162, 75, 0.14)',
  },
  admin: {
    label: 'Admin',
    badge: 'Admin',
    accent: '#1F4D2B',
    accentText: '#1F4D2B',
    tint: 'rgba(31, 77, 43, 0.1)',
  },
  user: {
    label: 'User',
    badge: 'Team',
    accent: '#FF8C1A',
    accentText: '#A64B00',
    tint: 'rgba(255, 140, 26, 0.12)',
  },
};
