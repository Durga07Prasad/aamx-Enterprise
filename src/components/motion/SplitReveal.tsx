import { useEffect, useRef, type ElementType } from 'react';
import { useReducedMotion } from 'motion/react';
import { cn } from '../../lib/cn';
import { loadGsap } from '../../lib/gsap';

/*
 * Headline reveal: GSAP SplitText splits the text into lines and words,
 * wraps each line in a clipping mask, and raises the words into place
 * (transform + opacity only). GSAP is lazy-loaded (lib/gsap.ts).
 *
 * Why GSAP here and Motion elsewhere: only SplitText knows where the
 * browser wrapped the lines, and it re-splits on resize and when the web
 * fonts finish loading — returning the tween from onSplit lets it carry
 * the progress over instead of replaying.
 *
 * The text is hidden until GSAP is ready (so it never flashes, then jumps),
 * with a short safety timer that shows it if GSAP is slow or fails. With
 * reduced motion it is plain text.
 */

const SAFETY_MS = 1400;

export function SplitReveal({
  text,
  as: Tag = 'h1',
  className,
  delay = 0.1,
  id,
}: {
  /** Plain text only: the element is keyed on it, so new text gets a fresh split. */
  text: string;
  as?: ElementType;
  className?: string;
  /** Seconds before the first line starts rising. */
  delay?: number;
  id?: string;
}) {
  const reduce = useReducedMotion() ?? false;
  return reduce ? (
    <Tag id={id} className={className}>
      {text}
    </Tag>
  ) : (
    <Animated key={text} text={text} Tag={Tag} className={className} delay={delay} id={id} />
  );
}

function Animated({
  text,
  Tag,
  className,
  delay,
  id,
}: {
  text: string;
  Tag: ElementType;
  className?: string;
  delay: number;
  id?: string;
}) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let cancelled = false;
    let revert: (() => void) | undefined;
    const show = () => {
      el.style.opacity = '1';
    };
    const safety = window.setTimeout(show, SAFETY_MS);

    loadGsap()
      .then(({ gsap, SplitText }) => {
        if (cancelled) return;
        window.clearTimeout(safety);
        // already shown by the safety timer: don't hide it again
        const late = el.style.opacity === '1';
        const split = SplitText.create(el, {
          type: 'lines,words',
          mask: 'lines',
          linesClass: 'split-line',
          autoSplit: true,
          onSplit(self) {
            show();
            if (late) return undefined;
            return gsap.from(self.words, {
              yPercent: 115,
              opacity: 0,
              rotate: 2.5,
              transformOrigin: '0% 100%',
              duration: 1.05,
              ease: 'expo.out',
              stagger: { each: 0.045 },
              delay,
            });
          },
        });
        revert = () => split.revert();
      })
      .catch(show);

    return () => {
      cancelled = true;
      window.clearTimeout(safety);
      revert?.();
    };
  }, [delay]);

  return (
    <Tag ref={ref} id={id} className={cn('split-reveal', className)} style={{ opacity: 0 }}>
      {text}
    </Tag>
  );
}
