import { cn } from '../../lib/cn';

/** The lockup: the AamX logo, a rule, then the business name. */
export function Wordmark({ className }: { className?: string }) {
  return (
    <div className={cn('flex items-center gap-2.5 sm:gap-3', className)}>
      <img src="/aamx-logo.png" alt="" width={480} height={117} className="h-6 w-auto sm:h-8" />
      <span aria-hidden="true" className="h-6 w-px shrink-0 bg-ink/25 sm:h-8" />
      <span className="font-display text-[16px] font-semibold leading-tight tracking-[-0.01em] text-ink sm:text-[22px]">
        AamX Enterprises
      </span>
    </div>
  );
}
