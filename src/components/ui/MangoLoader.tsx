import { cn } from '../../lib/cn';

/** A spinning mango cross-section. */
export function MangoLoader({ className, label = 'Loading' }: { className?: string; label?: string }) {
  return (
    <span role="status" className={cn('inline-flex items-center justify-center', className)}>
      <svg
        viewBox="0 0 40 40"
        className="size-full animate-[spin_1.1s_linear_infinite] motion-reduce:animate-pulse"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="mango-slice-flesh" cx="50%" cy="50%" r="55%">
            <stop offset="0" stopColor="#FFE9A8" />
            <stop offset="0.6" stopColor="#FFB627" />
            <stop offset="1" stopColor="#FF8C1A" />
          </radialGradient>
        </defs>
        <circle cx="20" cy="20" r="18" fill="#7FA83A" />
        <circle cx="20" cy="20" r="16.2" fill="#FFD25A" />
        <circle cx="20" cy="20" r="15" fill="url(#mango-slice-flesh)" />
        {Array.from({ length: 10 }, (_, i) => {
          const a = (i / 10) * Math.PI * 2;
          return (
            <line
              key={i}
              x1={20 + Math.cos(a) * 6.5}
              y1={20 + Math.sin(a) * 9}
              x2={20 + Math.cos(a) * 13.5}
              y2={20 + Math.sin(a) * 13.5}
              stroke="#fff"
              strokeOpacity="0.45"
              strokeWidth="0.9"
              strokeLinecap="round"
            />
          );
        })}
        <ellipse cx="20" cy="20" rx="4.6" ry="8.6" fill="#FFF3D1" stroke="#E9C46A" strokeWidth="0.9" />
        <ellipse cx="20" cy="20" rx="1.6" ry="5.4" fill="#F1D9A0" />
      </svg>
      <span className="sr-only">{label}</span>
    </span>
  );
}
