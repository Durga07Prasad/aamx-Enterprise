import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router';
import { SCENES, parseSceneParam, type SceneName, type SceneTheme } from '../../lib/scenes';
import { SEASONS, parseSeasonParam, seasonAt, type SeasonName, type SeasonTheme } from '../../lib/seasons';
import type { DeviceTier } from '../../lib/budget';
import { useDeviceTier, usePageVisible } from '../../lib/hooks';
import { useSceneClock } from './useSceneClock';

/*
 * One source of truth for "what does the world look like right now":
 * time of day (dawn/day/evening/night), season/festival, and the device
 * budget tier. Any component can react to it with useScene().
 *
 * It also mirrors the state onto <html> so plain CSS can react too:
 *   data-scene="night"  data-season="diwali"  data-page-hidden (while hidden)
 * index.css pauses every CSS animation while data-page-hidden is set.
 */

interface SceneContextValue {
  scene: SceneName;
  season: SeasonName;
  sceneTheme: SceneTheme;
  seasonTheme: SeasonTheme;
  /** True while ?scene= / ?season= override the clock (preview mode). */
  previewingScene: boolean;
  previewingSeason: boolean;
  tier: DeviceTier;
}

const SceneContext = createContext<SceneContextValue | null>(null);

/** The season for today; re-checked every 10 minutes and when the tab returns. */
function useSeasonClock(forced: SeasonName | null): SeasonName {
  const [season, setSeason] = useState<SeasonName>(() => forced ?? seasonAt(new Date()));
  useEffect(() => {
    if (forced) {
      setSeason(forced);
      return;
    }
    const tick = () => setSeason(seasonAt(new Date()));
    tick();
    const id = window.setInterval(tick, 10 * 60_000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [forced]);
  return season;
}

export function SceneProvider({ children }: { children: ReactNode }) {
  const { search } = useLocation();
  const sceneParam = parseSceneParam(search);
  const seasonParam = parseSeasonParam(search);
  const scene = useSceneClock(sceneParam);
  const season = useSeasonClock(seasonParam);
  const visible = usePageVisible();
  const tier = useDeviceTier();

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.scene = scene;
    root.dataset.season = season;
  }, [scene, season]);

  useEffect(() => {
    document.documentElement.toggleAttribute('data-page-hidden', !visible);
  }, [visible]);

  const value = useMemo<SceneContextValue>(
    () => ({
      scene,
      season,
      sceneTheme: SCENES[scene],
      seasonTheme: SEASONS[season],
      previewingScene: sceneParam !== null,
      previewingSeason: seasonParam !== null,
      tier,
    }),
    [scene, season, sceneParam, seasonParam, tier],
  );

  return <SceneContext.Provider value={value}>{children}</SceneContext.Provider>;
}

export function useScene() {
  const ctx = useContext(SceneContext);
  if (!ctx) throw new Error('useScene must be used inside <SceneProvider>');
  return ctx;
}
