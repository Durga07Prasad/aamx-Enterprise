import type { MouseEventHandler, PointerEvent, ReactNode } from 'react';
import { AnimatePresence, motion, type HTMLMotionProps, type Variants } from 'motion/react';
import { Link } from 'react-router';
import { ArrowUpRight } from 'lucide-react';
import { cn } from '../../lib/cn';
import { useJuiceRipple } from './JuiceRipple';
import { MangoLoader } from './MangoLoader';

/*
 * <AamwalaButton> — the one button used across the app.
 *
 *  • hover: lifts 2px, a saffron gradient fills in from the left, the icon
 *           tilts like a mango swaying on its stem, a shimmer sweeps across
 *  • press: scales to 0.97 and splashes a juice-drop ripple from the press point
 *  • `to` renders a router link with the same look
 *  • size="tile" is the large module tile used on the dashboards
 */

export type ButtonVariant = 'primary' | 'ghost' | 'gold' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon' | 'tile';

interface OwnProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ReactNode;
  trailingIcon?: ReactNode;
  loading?: boolean;
  /** Tile only: second line under the label. */
  description?: string;
  /** Tile only: small chip in the corner, e.g. "Soon". */
  badge?: string;
  fullWidth?: boolean;
  /** A slow golden light sweep every ~6s (for the main call to action). */
  shine?: boolean;
  /** Seconds before the first sweep (default 1.5). Offset neighbours so they take turns. */
  shineDelay?: number;
  className?: string;
  children?: ReactNode;
}

type AsButton = OwnProps &
  Omit<HTMLMotionProps<'button'>, keyof OwnProps | 'children'> & {
    to?: undefined;
  };

type AsLink = OwnProps & {
  to: string;
  state?: unknown;
  replace?: boolean;
  onClick?: MouseEventHandler<HTMLAnchorElement>;
  'aria-label'?: string;
  title?: string;
};

export type AamwalaButtonProps = AsButton | AsLink;

const MotionLink = motion.create(Link);

const VARIANT_CLASS: Record<ButtonVariant, string> = {
  primary:
    'text-ink border border-[#E89A1C]/70 bg-[linear-gradient(120deg,#FFC94D_0%,#F4A300_48%,#FF8C1A_100%)] shadow-[0_10px_24px_-12px_rgba(214,110,0,.75),inset_0_1px_0_rgba(255,255,255,.55)]',
  ghost: 'text-ink border border-gold/55 bg-white/40 hover:border-gold',
  gold: 'text-ink border border-gold/50 bg-ivory shadow-[0_1px_0_rgba(255,255,255,.9)_inset,0_8px_22px_-16px_rgba(42,26,10,.45)] hover:border-gold',
  danger: 'text-ember border border-flame/45 bg-[#FFF3EC] hover:border-flame',
};

const FILL: Record<ButtonVariant, string> = {
  primary: 'linear-gradient(120deg,#FFD873 0%,#FFB21A 50%,#FF9A30 100%)',
  ghost: 'linear-gradient(100deg,#FFF3D6 0%,#FFDC8E 65%,#F7BE4A 100%)',
  gold: 'linear-gradient(100deg,#FFF3D6 0%,#FFDA87 60%,#F5B83F 100%)',
  danger: 'linear-gradient(100deg,#FFE7DA 0%,#FFC2A6 100%)',
};

const SIZE_CLASS: Record<ButtonSize, string> = {
  sm: 'h-9 gap-2 rounded-full px-4 text-[13px]',
  md: 'h-11 gap-2.5 rounded-full px-5 text-sm',
  lg: 'h-14 gap-3 rounded-2xl px-7 text-[15px]',
  icon: 'size-10 rounded-full p-0',
  tile: 'w-full min-h-[116px] rounded-[22px] p-5 text-left',
};

const buttonMotion: Variants = {
  rest: { y: 0, scale: 1 },
  hover: { y: -2, scale: 1, transition: { type: 'spring', stiffness: 380, damping: 22 } },
  tap: { y: 0, scale: 0.97, transition: { type: 'spring', stiffness: 520, damping: 26 } },
};

const iconMotion: Variants = {
  rest: { rotate: 0 },
  hover: { rotate: [0, -13, 9, -5, 2, 0], transition: { duration: 0.85, ease: 'easeInOut' } },
  tap: { rotate: -6 },
};

export function AamwalaButton(props: AamwalaButtonProps) {
  const {
    variant = 'gold',
    size = 'md',
    icon,
    trailingIcon,
    loading = false,
    description,
    badge,
    fullWidth,
    shine = false,
    shineDelay,
    className,
    children,
  } = props;

  const ripple = useJuiceRipple(variant === 'primary' ? 'light' : 'juice');
  const isTile = size === 'tile';
  const disabled = 'to' in props && props.to !== undefined ? false : Boolean((props as AsButton).disabled) || loading;

  const classes = cn(
    'aw-btn group relative isolate inline-flex select-none items-center justify-center overflow-hidden font-semibold',
    'focus-ring transition-[border-color,box-shadow,opacity] duration-300',
    'disabled:cursor-not-allowed disabled:opacity-60',
    VARIANT_CLASS[variant],
    SIZE_CLASS[size],
    isTile && 'justify-start',
    fullWidth && 'w-full',
    className,
  );

  const content = (
    <>
      {/* saffron fill from the left */}
      <span aria-hidden="true" className="aw-fill absolute inset-0 -z-10" style={{ background: FILL[variant] }} />
      {/* shimmer sweep */}
      <span
        aria-hidden="true"
        className="aw-shimmer pointer-events-none absolute inset-y-0 left-0 -z-10 w-1/3 bg-[linear-gradient(90deg,transparent,rgba(255,255,255,.65),transparent)]"
      />
      {shine && (
        <span
          aria-hidden="true"
          className={cn(
            'aw-autoshine pointer-events-none absolute inset-y-0 left-0 -z-10 w-1/2',
            // a cream glint on saffron buttons, a gold glint on the light ones
            variant === 'primary'
              ? 'bg-[linear-gradient(100deg,transparent,rgba(255,247,214,.8),transparent)]'
              : 'bg-[linear-gradient(100deg,transparent,rgba(240,176,48,.42),rgba(255,236,170,.5),transparent)]',
          )}
          style={shineDelay !== undefined ? { animationDelay: `${shineDelay}s` } : undefined}
        />
      )}
      {ripple.layer}

      {isTile ? (
        <span className="relative z-10 flex w-full items-center gap-4">
          {icon && (
            <motion.span
              variants={iconMotion}
              style={{ originX: 0.5, originY: 0 }}
              className="grid size-[52px] shrink-0 place-items-center rounded-2xl border border-gold/45 bg-cream text-leaf shadow-[inset_0_1px_0_rgba(255,255,255,.9)] transition-colors duration-300 group-hover:border-gold group-hover:bg-ivory"
            >
              {icon}
            </motion.span>
          )}
          <span className="min-w-0 flex-1">
            <span className="block font-display text-[17px] font-semibold leading-snug text-ink">{children}</span>
            {description && (
              <span className="mt-1 block text-[13px] font-medium leading-snug text-ink-soft">{description}</span>
            )}
          </span>
          <ArrowUpRight aria-hidden="true" className="aw-arrow size-5 shrink-0 text-gold-deep opacity-50" />
          {badge && (
            <span className="absolute -right-1 -top-1 rounded-full border border-leaf/15 bg-leaf/[0.07] px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.14em] text-leaf">
              {badge}
            </span>
          )}
        </span>
      ) : (
        <span className="relative z-10 inline-flex items-center justify-center gap-[inherit]">
          <AnimatePresence mode="popLayout" initial={false}>
            {loading ? (
              <motion.span
                key="loading"
                className="inline-flex items-center gap-2.5"
                initial={{ opacity: 0, scale: 0.6 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.6 }}
              >
                <MangoLoader className="size-7" label="Please wait" />
              </motion.span>
            ) : (
              <motion.span
                key="label"
                className="inline-flex items-center gap-[inherit]"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
              >
                {icon && (
                  <motion.span variants={iconMotion} style={{ originX: 0.5, originY: 0.1 }} className="inline-flex">
                    {icon}
                  </motion.span>
                )}
                {children}
                {trailingIcon}
              </motion.span>
            )}
          </AnimatePresence>
        </span>
      )}
    </>
  );

  const shared = {
    className: classes,
    variants: buttonMotion,
    initial: 'rest' as const,
    animate: 'rest' as const,
    whileHover: disabled ? undefined : ('hover' as const),
    whileTap: disabled ? undefined : ('tap' as const),
  };

  if ('to' in props && props.to !== undefined) {
    const { to, state, replace, onClick, title } = props;
    return (
      <MotionLink
        {...shared}
        to={to}
        state={state}
        replace={replace}
        onClick={onClick}
        title={title}
        aria-label={props['aria-label']}
        onPointerDown={ripple.onPointerDown}
      >
        {content}
      </MotionLink>
    );
  }

  const {
    variant: _v,
    size: _s,
    icon: _i,
    trailingIcon: _t,
    loading: _l,
    description: _d,
    badge: _b,
    fullWidth: _f,
    shine: _sh,
    shineDelay: _sd,
    className: _c,
    children: _ch,
    to: _to,
    onPointerDown,
    disabled: _dis,
    type = 'button',
    ...rest
  } = props as AsButton;

  return (
    <motion.button
      {...rest}
      {...shared}
      type={type}
      disabled={disabled}
      aria-busy={loading || undefined}
      onPointerDown={(e: PointerEvent<HTMLButtonElement>) => {
        if (!disabled) ripple.onPointerDown(e);
        onPointerDown?.(e);
      }}
    >
      {content}
    </motion.button>
  );
}
