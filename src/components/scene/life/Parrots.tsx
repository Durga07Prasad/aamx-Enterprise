import { useEffect, useState, type CSSProperties } from 'react';
import { PARROT_INTERVAL } from '../../../lib/budget';
import { useAmbientMotion } from '../../../lib/hooks';
import { useScene } from '../SceneContext';
import { ParrotArt } from './art';

interface Flight {
  id: number;
  dir: 1 | -1;
  top: number;
  duration: number;
}

const rand = (min: number, max: number) => min + Math.random() * (max - min);

/**
 * Every 20–30s a pair of green parakeets crosses the sky. The flight, the
 * gentle rise-and-fall and the wing-flap are CSS keyframes (transform only),
 * so they pause with the rest of the page when the tab is hidden.
 * Day and evening only; off with reduced motion.
 */
export function Parrots() {
  const { enabled, reduce } = useAmbientMotion();
  const { tier } = useScene();
  const [flight, setFlight] = useState<Flight | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let timer = 0;
    const launch = () => {
      // Open sky below the foliage and above the headline (phones: above the card).
      const top = tier === 'lite' ? rand(15, 21) : rand(26, 34);
      setFlight({ id: Date.now(), dir: Math.random() > 0.5 ? 1 : -1, top, duration: rand(8.5, 10.5) });
      timer = window.setTimeout(launch, rand(PARROT_INTERVAL[0], PARROT_INTERVAL[1]) * 1000);
    };
    // first pair arrives a few seconds after the page settles
    timer = window.setTimeout(launch, rand(4, 8) * 1000);
    return () => window.clearTimeout(timer);
  }, [enabled, tier]);

  if (reduce || !flight) return null;

  const width = tier === 'lite' ? 64 : 92;
  const [x0, x1] = flight.dir === 1 ? ['-20vw', '115vw'] : ['115vw', '-20vw'];

  const bird = (lead: boolean) => (
    <div
      className="parrot-flight absolute left-0"
      style={
        {
          top: `${flight.top + (lead ? 0 : 4.5)}%`,
          '--x0': x0,
          '--x1': x1,
          animationDuration: `${flight.duration}s`,
          animationDelay: lead ? '0s' : '0.45s',
        } as CSSProperties
      }
      onAnimationEnd={(e) => {
        if (!lead && e.target === e.currentTarget) setFlight(null);
      }}
    >
      <div
        className="parrot-bob"
        style={{ '--bob': lead ? '-16px' : '-12px', animationDelay: lead ? '0s' : '-0.6s' } as CSSProperties}
      >
        <div style={{ transform: `scaleX(${flight.dir}) scale(${lead ? 1 : 0.84})` }}>
          <ParrotArt width={width} flapDelay={lead ? 0 : -0.14} />
        </div>
      </div>
    </div>
  );

  return (
    <div key={flight.id} aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      {bird(true)}
      {bird(false)}
    </div>
  );
}
