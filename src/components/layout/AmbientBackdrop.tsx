import { useDeviceTier } from '../../lib/hooks';
import { cn } from '../../lib/cn';

/**
 * The warm light behind every signed-in page: cream paper grain and three
 * very soft light orbs (saffron, gold, leaf) drifting over ~40s.
 *
 * It is one fixed layer, so scrolling never repaints it (unlike
 * `background-attachment: fixed`). The orbs are pre-softened radial
 * gradients — no blur filter — and only their transform animates (CSS
 * keyframes, compositor thread). They hold still on lite devices, with
 * reduced motion, and while the tab is hidden (see index.css).
 */
export function AmbientBackdrop() {
  const still = useDeviceTier() === 'lite';
  return (
    <div aria-hidden="true" className={cn('ambient pointer-events-none fixed inset-0 -z-10 overflow-hidden', still && 'is-still')}>
      <div className="ambient-orb ambient-orb--a" />
      <div className="ambient-orb ambient-orb--b" />
      <div className="ambient-orb ambient-orb--c" />
      <div className="ambient-grain absolute inset-0" />
    </div>
  );
}
