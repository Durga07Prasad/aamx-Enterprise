import { cn } from '../../lib/cn';

interface WordmarkProps {
  className?: string;
  /** "ink" on light grounds, "cream" on the green sidebar, "inherit" follows currentColor. */
  tone?: 'ink' | 'cream' | 'inherit';
  size?: 'sm' | 'md' | 'lg';
}

const SIZES = {
  sm: { word: 'text-[22px]', sub: 'text-[8.5px] tracking-[0.28em]' },
  md: { word: 'text-[28px]', sub: 'text-[9.5px] tracking-[0.32em]' },
  lg: { word: 'text-[34px]', sub: 'text-[10.5px] tracking-[0.34em]' },
};

/** The AamX Enterprises lockup: "AamX" with "Enterprises" beneath. */
export function Wordmark({ className, tone = 'ink', size = 'md' }: WordmarkProps) {
  const s = SIZES[size];
  const color = tone === 'ink' ? 'text-ink' : tone === 'cream' ? 'text-cream' : '';
  const accent = tone === 'cream' ? 'text-gold-soft' : tone === 'ink' ? 'text-gold-deep' : '';
  return (
    <div className={cn('flex items-center gap-3', color, className)}>
      <div className="leading-none" aria-label="AamX Enterprises" role="img">
        <div aria-hidden="true" className={cn('font-display font-semibold tracking-tight', s.word)}>
          Aam<span className={cn('italic', accent)}>X</span>
        </div>
        <div aria-hidden="true" className={cn('mt-1.5 font-sans font-bold uppercase opacity-85', s.sub)}>
          Enterprises
        </div>
      </div>
    </div>
  );
}
