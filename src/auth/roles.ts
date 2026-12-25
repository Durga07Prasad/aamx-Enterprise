export type Role = 'super_admin' | 'admin' | 'user';

export const ROLES: Role[] = ['super_admin', 'admin', 'user'];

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
  /** Card heading on the login page. */
  heading: string;
  blurb: string;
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
    heading: 'Super Admin sign in',
    blurb: 'Full command of the orchard.',
    accent: '#C9A24B',
    accentText: '#7A5C14',
    tint: 'rgba(201, 162, 75, 0.14)',
  },
  admin: {
    label: 'Admin',
    badge: 'Admin',
    heading: 'Admin sign in',
    blurb: 'Run the day’s operations.',
    accent: '#1F4D2B',
    accentText: '#1F4D2B',
    tint: 'rgba(31, 77, 43, 0.1)',
  },
  user: {
    label: 'User',
    badge: 'Team',
    heading: 'Team sign in',
    blurb: 'Record today’s entries.',
    accent: '#FF8C1A',
    accentText: '#A64B00',
    tint: 'rgba(255, 140, 26, 0.12)',
  },
};
