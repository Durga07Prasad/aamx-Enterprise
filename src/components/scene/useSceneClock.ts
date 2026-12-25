import { useEffect, useState } from 'react';
import { SCENE_ORDER, sceneAt, type SceneName } from '../../lib/scenes';

/**
 * The scene for the visitor's local time. Re-checks every 15s (and when the
 * tab becomes visible again), so the orchard moves on to the next time of
 * day while the page is open. A forced scene (?scene=night) wins; "cycle"
 * steps through every scene every 6 seconds for previewing the fades.
 */
export function useSceneClock(param: SceneName | 'cycle' | null): SceneName {
  const [scene, setScene] = useState<SceneName>(() => (param && param !== 'cycle' ? param : sceneAt(new Date())));

  useEffect(() => {
    if (param && param !== 'cycle') {
      setScene(param);
      return;
    }
    if (param === 'cycle') {
      const id = window.setInterval(
        () => setScene((s) => SCENE_ORDER[(SCENE_ORDER.indexOf(s) + 1) % SCENE_ORDER.length]!),
        6000,
      );
      return () => window.clearInterval(id);
    }
    const tick = () => setScene(sceneAt(new Date()));
    tick();
    const id = window.setInterval(tick, 15_000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [param]);

  return scene;
}
