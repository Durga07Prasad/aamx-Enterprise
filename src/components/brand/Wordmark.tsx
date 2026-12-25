import { cn } from '../../lib/cn';
import { MangoMark } from './MangoMark';

interface WordmarkProps {
  className?: string;
  /** "ink" on light grounds, "cream" on the green sidebar, "inherit" follows currentColor. */
  tone?: 'ink' | 'cream' | 'inherit';
  size?: 'sm' | 'md' | 'lg';
}

const SIZES = {
  sm: { mark: 'size-8', word: 'text-[22px]', sub: 'text-[8.5px] tracking-[0.28em]' },
  md: { mark: 'size-10', word: 'text-[28px]', sub: 'text-[9.5px] tracking-[0.32em]' },
  lg: { mark: 'size-12', word: 'text-[34px]', sub: 'text-[10.5px] tracking-[0.34em]' },
};

/** The AamX Enterprises lockup: mango mark, "AamX", and "Enterprises" beneath. */
export function Wordmark({ className, tone = 'ink', size = 'md' }: WordmarkProps) {
  const s = SIZES[size];
  const color = tone === 'ink' ? 'text-ink' : tone === 'cream' ? 'text-cream' : '';
  const accent = tone === 'cream' ? 'text-gold-soft' : tone === 'ink' ? 'text-gold-deep' : '';
  return (
    <div className={cn('flex items-center gap-3', color, className)}>
      <MangoMark className={cn(s.mark, 'shrink-0 drop-shadow-sm')} tone={tone === 'cream' ? 'cream' : 'color'} />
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
