import type { InputHTMLAttributes, ReactNode, Ref } from 'react';
import { cn } from '../../lib/cn';

interface FloatingInputProps extends InputHTMLAttributes<HTMLInputElement> {
  id: string;
  label: string;
  invalid?: boolean;
  /** Content pinned to the right edge (e.g. show/hide password). */
  trailing?: ReactNode;
  icon?: ReactNode;
  ref?: Ref<HTMLInputElement>;
}

/** Login field with a label that floats up on focus (transform only) and a gold focus ring. */
export function FloatingInput({ id, label, invalid, trailing, icon, className, ref, ...rest }: FloatingInputProps) {
  return (
    <div className={cn('relative', className)}>
      {icon && (
        <span className="pointer-events-none absolute left-4 top-1/2 z-10 -translate-y-1/2 text-ink-soft/70">{icon}</span>
      )}
      <input
        ref={ref}
        id={id}
        placeholder=" "
        aria-invalid={invalid || undefined}
        className={cn(
          'peer h-[58px] w-full rounded-2xl border bg-white/75 pb-2 pt-6 text-[15px] font-medium text-ink outline-none',
          'transition-[border-color,box-shadow,background-color] duration-300',
          'placeholder:text-transparent focus:bg-white',
          icon ? 'pl-11' : 'pl-4',
          trailing ? 'pr-12' : 'pr-4',
          invalid
            ? 'border-flame shadow-[0_0_0_4px_rgba(228,87,46,.16)]'
            : 'border-[#E6D6B4] hover:border-gold/70 focus:border-gold focus:shadow-[0_0_0_4px_rgba(201,162,75,.28)]',
        )}
        {...rest}
      />
      <label
        htmlFor={id}
        className={cn(
          'pointer-events-none absolute top-[19px] origin-left text-[15px] font-medium text-ink-soft',
          'transition-[translate,scale,color] duration-200 ease-out',
          icon ? 'left-11' : 'left-4',
          'peer-focus:-translate-y-[11px] peer-focus:scale-[0.78] peer-focus:text-gold-deep',
          'peer-[:not(:placeholder-shown)]:-translate-y-[11px] peer-[:not(:placeholder-shown)]:scale-[0.78]',
          'peer-autofill:-translate-y-[11px] peer-autofill:scale-[0.78]',
          invalid && 'text-ember peer-focus:text-ember',
        )}
      >
        {label}
      </label>
      {trailing && <span className="absolute right-2 top-1/2 z-10 -translate-y-1/2">{trailing}</span>}
    </div>
  );
}
