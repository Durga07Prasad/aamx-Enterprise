import { Suspense, useState } from 'react';
import { useLocation, useOutlet } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { pageTransition } from '../../lib/motion';
import { RipeningLoader } from '../ui/RipeningLoader';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';

/** Shell for every signed-in page: sidebar, top bar, animated page area. */
export function AppLayout() {
  const outlet = useOutlet();
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="paper min-h-dvh">
      <a
        href="#main"
        className="fixed left-4 top-3 z-[95] -translate-y-20 rounded-full bg-leaf px-4 py-2 text-sm font-bold text-cream transition focus:translate-y-0"
      >
        Skip to content
      </a>
      <Sidebar mobileOpen={menuOpen} onClose={() => setMenuOpen(false)} />
      <div className="flex min-h-dvh flex-col lg:pl-[284px]">
        <TopBar onMenu={() => setMenuOpen(true)} />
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
        <footer className="px-4 pb-6 text-center text-[12px] font-semibold text-ink-soft sm:px-6 lg:px-10">
          © {new Date().getFullYear()} AamX Enterprises
        </footer>
      </div>
    </div>
  );
}
