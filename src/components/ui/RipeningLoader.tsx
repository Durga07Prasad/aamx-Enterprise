import { MANGO_BODY } from '../scene/Mango';
import { useSvgId } from '../../lib/hooks';
import { cn } from '../../lib/cn';

/*
 * Page loader: a young green mango sways on its stem and ripens to gold,
 * then a fresh one grows in and it starts again. Opacity + transform only
 * (CSS, so it pauses with the tab). It fades in after a short delay so quick
 * loads never flash it. Reduced motion: no sway, just the slow colour fade.
 */
export function RipeningLoader({ size = 64, label = 'Loading', caption, className }: { size?: number; label?: string; caption?: string; className?: string }) {
  const id = useSvgId('ripen');
  return (
    <div role="status" className={cn('ripen-in flex flex-col items-center gap-3', className)}>
      <svg aria-hidden="true" viewBox="-6 -4 112 150" style={{ height: size, width: size * (112 / 150) }} className="ripen-sway overflow-visible">
        <defs>
          <radialGradient id={`${id}-g`} cx="36%" cy="32%" r="78%">
            <stop offset="0" stopColor="#C9E27A" />
            <stop offset=".55" stopColor="#7FA83A" />
            <stop offset="1" stopColor="#3F7A2E" />
          </radialGradient>
          <radialGradient id={`${id}-y`} cx="36%" cy="32%" r="78%">
            <stop offset="0" stopColor="#FFE38F" />
            <stop offset=".55" stopColor="#F4A300" />
            <stop offset="1" stopColor="#E0661A" />
          </radialGradient>
          <radialGradient id={`${id}-b`} cx="80%" cy="28%" r="60%">
            <stop offset="0" stopColor="#E8481C" stopOpacity=".6" />
            <stop offset="1" stopColor="#E8481C" stopOpacity="0" />
          </radialGradient>
        </defs>
        <path d="M50 0C50.5 8 49 14 50.5 24" stroke="#5B3A22" strokeWidth="4" fill="none" strokeLinecap="round" />
        <path d="M51 9C60-1 80-4 97 4 85 16 64 18 51 9Z" fill="#2F6B3A" />
        <g className="ripen-fruit">
          <path d={MANGO_BODY} fill={`url(#${id}-g)`} />
          <path d={MANGO_BODY} fill={`url(#${id}-y)`} className="ripen-gold" />
          <path d={MANGO_BODY} fill={`url(#${id}-b)`} className="ripen-blush" />
          <ellipse cx="35" cy="58" rx="8" ry="19" transform="rotate(-22 35 58)" fill="#fff" opacity=".35" />
        </g>
      </svg>
      {caption && <span className="text-[11.5px] font-extrabold uppercase tracking-[0.26em] text-ink-soft">{caption}</span>}
      <span className="sr-only">{label}</span>
    </div>
  );
}
