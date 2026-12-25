import type { JSX, SVGProps } from 'react';
import type { Role } from '../../auth/roles';

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

const base = (size = 18): SVGProps<SVGSVGElement> => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  'aria-hidden': true,
  focusable: false,
});

/** Crown — Super Admin. */
export function CrownIcon({ size, ...p }: IconProps) {
  return (
    <svg {...base(size)} {...p}>
      <path
        d="M3.5 8.2l4.1 3.4L12 5l4.4 6.6 4.1-3.4-1.6 9.3H5.1L3.5 8.2z"
        fill="currentColor"
        fillOpacity="0.18"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M5.4 20h13.2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="12" cy="4.4" r="1.2" fill="currentColor" />
      <circle cx="3.3" cy="7.6" r="1" fill="currentColor" />
      <circle cx="20.7" cy="7.6" r="1" fill="currentColor" />
    </svg>
  );
}

/** Shield with a leaf — Admin. */
export function ShieldIcon({ size, ...p }: IconProps) {
  return (
    <svg {...base(size)} {...p}>
      <path
        d="M12 3l7 2.8v5.4c0 4.6-3 8.2-7 9.8-4-1.6-7-5.2-7-9.8V5.8L12 3z"
        fill="currentColor"
        fillOpacity="0.14"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M9 14.6c.2-3.3 2.4-5.4 6-5.6-.2 3.4-2.5 5.5-6 5.6z" fill="currentColor" />
      <path d="M9 14.6l3-3" stroke="#fff" strokeOpacity="0.7" strokeWidth="0.9" strokeLinecap="round" />
    </svg>
  );
}

/** Mango — User / team. */
export function MangoIcon({ size, ...p }: IconProps) {
  return (
    <svg {...base(size)} {...p}>
      <path
        d="M12.4 6.6c4.4-.4 7.2 3.3 6.9 8-.3 4.8-3.6 7.9-7.4 7.8-3.5-.1-6.1-2.7-6.2-6.1-.1-3.9 1.7-6.2 3.1-7.7 1.1-1.2 2.2-1.9 3.6-2z"
        fill="currentColor"
        fillOpacity="0.2"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <path d="M12.5 6.7c-.3-1.3-.2-2.5.3-3.6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M12.9 5.1c1.6-2.3 4.2-3.3 7-2.7-1.3 2.6-4.1 3.8-7 2.7z" fill="currentColor" />
      <ellipse cx="9.6" cy="12" rx="1" ry="2.2" transform="rotate(-24 9.6 12)" fill="currentColor" opacity="0.45" />
    </svg>
  );
}

/** Mango leaf glyph — errors, ornaments. */
export function LeafGlyph({ size, ...p }: IconProps) {
  return (
    <svg {...base(size)} {...p}>
      <path d="M3 13.5C5.5 6.8 12 3.6 21 4c-.9 8.6-5.6 14-13 14.6-2 .2-3.7-.4-5-1.5" fill="currentColor" fillOpacity="0.16" />
      <path
        d="M3 13.5C5.5 6.8 12 3.6 21 4c-.9 8.6-5.6 14-13 14.6-2 .2-3.7-.4-5-1.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M3.4 20.6C7.6 14.8 12 11 17 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

/** A single juice drop. */
export function JuiceDrop({ size, ...p }: IconProps) {
  return (
    <svg {...base(size)} {...p}>
      <path d="M12 2.8c3.6 4.6 6 8 6 11.1A6 6 0 0 1 6 13.9c0-3.1 2.4-6.5 6-11.1z" fill="currentColor" />
      <path d="M9.4 14.6a2.8 2.8 0 0 0 2 2.6" stroke="#fff" strokeOpacity="0.65" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}

export const ROLE_ICON: Record<Role, (p: IconProps) => JSX.Element> = {
  super_admin: CrownIcon,
  admin: ShieldIcon,
  user: MangoIcon,
};
