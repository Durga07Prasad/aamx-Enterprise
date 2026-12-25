import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronDown } from 'lucide-react';
import { cn } from '../../lib/cn';
import { LeafGlyph } from '../brand/icons';

/* Form building blocks used by every entry screen. Labels sit above inputs. */

const control = (invalid?: boolean) =>
  cn(
    'w-full rounded-xl border bg-white/80 text-[15px] font-medium text-ink outline-none',
    'transition-[border-color,box-shadow,background-color] duration-300 placeholder:text-ink-soft/55',
    'disabled:cursor-not-allowed disabled:bg-sand/50 disabled:text-ink-soft read-only:bg-sand/40',
    invalid
      ? 'border-flame shadow-[0_0_0_4px_rgba(228,87,46,.14)]'
      : 'border-[#E6D6B4] hover:border-gold/70 focus:border-gold focus:bg-white focus:shadow-[0_0_0_4px_rgba(201,162,75,.26)]',
  );

export function FieldError({ id, message }: { id: string; message?: string }) {
  return (
    <AnimatePresence initial={false}>
      {message && (
        <motion.p
          id={id}
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          className="mt-1.5 flex items-center gap-1.5 text-[13px] font-semibold text-ember"
        >
          <LeafGlyph size={14} className="shrink-0 -rotate-12" />
          {message}
        </motion.p>
      )}
    </AnimatePresence>
  );
}

interface FieldProps {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  optional?: boolean;
  className?: string;
  children: ReactNode;
  /** Small item on the right of the label row. */
  aside?: ReactNode;
}

export function Field({ id, label, hint, error, optional, className, children, aside }: FieldProps) {
  return (
    <div className={className}>
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-[13.5px] font-bold text-ink">
          {label}
          {optional && <span className="ml-1.5 text-[12px] font-semibold text-ink-soft">(optional)</span>}
        </label>
        {aside}
      </div>
      {children}
      {hint && !error && (
        <p id={`${id}-hint`} className="mt-1.5 text-[12.5px] font-medium text-ink-soft">
          {hint}
        </p>
      )}
      <FieldError id={`${id}-error`} message={error} />
    </div>
  );
}

const describedBy = (id: string, error?: string, hint?: boolean) =>
  [error ? `${id}-error` : null, hint ? `${id}-hint` : null].filter(Boolean).join(' ') || undefined;

type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  id: string;
  invalid?: boolean;
  prefix?: string;
  suffix?: ReactNode;
  hasHint?: boolean;
  errorText?: string;
};

export function TextInput({ id, invalid, prefix, suffix, className, hasHint, errorText, ...rest }: InputProps) {
  return (
    <div className="relative">
      {prefix && (
        <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[15px] font-bold text-gold-deep">
          {prefix}
        </span>
      )}
      <input
        id={id}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy(id, invalid ? errorText ?? 'x' : undefined, hasHint)}
        className={cn(control(invalid), 'h-12', prefix ? 'pl-9' : 'pl-4', suffix ? 'pr-11' : 'pr-4', className)}
        {...rest}
      />
      {suffix && <span className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-soft">{suffix}</span>}
    </div>
  );
}

type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & {
  id: string;
  invalid?: boolean;
  placeholder?: string;
  options: Array<string | { value: string; label: string }>;
};

export function SelectInput({ id, invalid, placeholder, options, className, ...rest }: SelectProps) {
  return (
    <div className="relative">
      <select
        id={id}
        aria-invalid={invalid || undefined}
        aria-describedby={invalid ? `${id}-error` : undefined}
        className={cn(control(invalid), 'h-12 appearance-none pl-4 pr-11', className)}
        {...rest}
      >
        {placeholder !== undefined && (
          <option value="" disabled>
            {placeholder}
          </option>
        )}
        {options.map((o) => {
          const opt = typeof o === 'string' ? { value: o, label: o } : o;
          return (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          );
        })}
      </select>
      <ChevronDown
        aria-hidden="true"
        className="pointer-events-none absolute right-4 top-1/2 size-4 -translate-y-1/2 text-gold-deep"
      />
    </div>
  );
}

type TextAreaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & { id: string; invalid?: boolean };

export function TextArea({ id, invalid, className, rows = 3, ...rest }: TextAreaProps) {
  return (
    <textarea
      id={id}
      rows={rows}
      aria-invalid={invalid || undefined}
      aria-describedby={invalid ? `${id}-error` : undefined}
      className={cn(control(invalid), 'resize-y px-4 py-3 leading-relaxed', className)}
      {...rest}
    />
  );
}

/** A value the system fills in (IDs, dates, computed totals). */
export function ReadonlyValue({ id, value, emphasis }: { id: string; value: ReactNode; emphasis?: boolean }) {
  return (
    <div
      id={id}
      className={cn(
        'flex h-12 items-center rounded-xl border border-dashed border-gold/50 bg-cream/70 px-4 text-[15px] font-semibold tabular',
        emphasis ? 'text-leaf' : 'text-ink',
      )}
    >
      {value}
    </div>
  );
}

/** Pill-style toggle between a few options (keyboard: arrow keys). */
export function Segmented<T extends string>({
  id,
  value,
  options,
  onChange,
  label,
}: {
  id: string;
  value: T;
  options: { value: T; label: string; tone?: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} id={id} className="inline-flex rounded-full border border-gold/40 bg-white/60 p-1">
      {options.map((o, i) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(o.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                e.preventDefault();
                const next = options[(i + (e.key === 'ArrowRight' ? 1 : -1) + options.length) % options.length]!;
                onChange(next.value);
                (e.currentTarget.parentElement?.children[options.indexOf(next)] as HTMLElement | undefined)?.focus();
              }
            }}
            className="focus-ring relative rounded-full px-4 py-1.5 text-[13px] font-bold"
          >
            {active && (
              <motion.span
                layoutId={`${id}-pill`}
                className="absolute inset-0 rounded-full shadow-sm"
                style={{ background: o.tone ?? '#1F4D2B' }}
                transition={{ type: 'spring', stiffness: 420, damping: 34 }}
              />
            )}
            <span className={cn('relative', active ? 'text-cream' : 'text-ink-soft')}>{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}
