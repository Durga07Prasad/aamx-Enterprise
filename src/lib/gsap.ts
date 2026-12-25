import type { gsap as GSAP } from 'gsap';
import type { SplitText as SplitTextType } from 'gsap/SplitText';

/*
 * GSAP is only used for line-masked headline reveals (SplitText), so it is
 * never part of the entry bundle. The first call fetches it; every later call
 * shares the same promise. Call `preloadGsap()` on idle to warm it up before
 * a headline mounts.
 */

export interface GsapKit {
  gsap: typeof GSAP;
  SplitText: typeof SplitTextType;
}

let kit: Promise<GsapKit> | null = null;

export function loadGsap(): Promise<GsapKit> {
  kit ??= Promise.all([import('gsap'), import('gsap/SplitText')])
    .then(([core, split]) => {
      core.gsap.registerPlugin(split.SplitText);
      return { gsap: core.gsap, SplitText: split.SplitText };
    })
    .catch((err: unknown) => {
      // let a later call try again (e.g. after a flaky network moment)
      kit = null;
      throw err;
    });
  return kit;
}

/** Fetch GSAP while the browser is idle, so the first reveal starts instantly. */
export function preloadGsap() {
  const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
  const go = () => void loadGsap().catch(() => undefined);
  if (w.requestIdleCallback) w.requestIdleCallback(go, { timeout: 2500 });
  else window.setTimeout(go, 600);
}
