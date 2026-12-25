import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { useLocation, useOutlet } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { pageTransition } from '../../lib/motion';
import { preloadGsap } from '../../lib/gsap';
import { RipeningLoader } from '../ui/RipeningLoader';
import { ScrollProgress } from '../motion/ScrollProgress';
import { AmbientBackdrop } from './AmbientBackdrop';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';

const loadPalette = () => import('./CommandPalette');
const CommandPalette = lazy(loadPalette);

/** Shell for every signed-in page: sidebar, top bar, animated page area, ⌘K palette. */
export function AppLayout() {
  const outlet = useOutlet();
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const openPalette = useCallback(() => setPaletteOpen(true), []);

  // ⌘K / Ctrl+K from anywhere inside the app
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setMenuOpen(false);
        setPaletteOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Warm the lazy chunks while the browser is idle, so they open instantly.
  useEffect(() => {
    preloadGsap();
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
    const go = () => void loadPalette().catch(() => undefined);
    if (w.requestIdleCallback) w.requestIdleCallback(go, { timeout: 4000 });
    else window.setTimeout(go, 1500);
  }, []);

  return (
    <div className="min-h-dvh">
      <AmbientBackdrop />
      <ScrollProgress />
      <a
        href="#main"
        className="fixed left-4 top-3 z-[95] -translate-y-20 rounded-full bg-leaf px-4 py-2 text-sm font-bold text-cream transition focus:translate-y-0"
      >
        Skip to content
      </a>
      <Sidebar mobileOpen={menuOpen} onClose={() => setMenuOpen(false)} />
      <div className="flex min-h-dvh flex-col lg:pl-[284px]">
        <TopBar onMenu={() => setMenuOpen(true)} onSearch={openPalette} />
        <main id="main" className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-7 sm:px-6 lg:px-10 lg:py-10">
          <AnimatePresence mode="wait">
            <motion.div key={pathname} variants={pageTransition} initial="initial" animate="animate" exit="exit">
              <Suspense
                fallback={
                  <div className="grid min-h-[40vh] place-items-center">
                    <RipeningLoader size={60} label="Loading page" />
                  </div>
                }
              >
                {outlet}
              </Suspense>
            </motion.div>
          </AnimatePresence>
        </main>
        <footer className="flex items-center justify-center gap-2.5 px-4 pb-7 pt-2 text-[12px] font-semibold text-ink-soft sm:px-6 lg:px-10">
          <span aria-hidden="true" className="h-px w-8 bg-gradient-to-r from-transparent to-gold/60" />
          <span>© {new Date().getFullYear()} AamX Enterprises</span>
          <span aria-hidden="true" className="size-1 rotate-45 bg-gold" />
          <span>Private workspace</span>
          <span aria-hidden="true" className="h-px w-8 bg-gradient-to-l from-transparent to-gold/60" />
        </footer>
      </div>

      <AnimatePresence>
        {paletteOpen && (
          <Suspense key="palette" fallback={null}>
            <CommandPalette onClose={() => setPaletteOpen(false)} />
          </Suspense>
        )}
      </AnimatePresence>
    </div>
  );
}
