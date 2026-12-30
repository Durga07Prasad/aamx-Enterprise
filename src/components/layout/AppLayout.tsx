import { Suspense, useEffect, useState } from 'react';
import { useLocation, useNavigate, useOutlet } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft } from 'lucide-react';
import { useUser } from '../../auth/AuthContext';
import { ROLE_HOME } from '../../auth/roles';
import { pageTransition } from '../../lib/motion';
import { preloadGsap } from '../../lib/gsap';
import { AamwalaButton } from '../ui/AamwalaButton';
import { RipeningLoader } from '../ui/RipeningLoader';
import { ScrollProgress } from '../motion/ScrollProgress';
import { AmbientBackdrop } from './AmbientBackdrop';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';

/** Shell for every signed-in page: sidebar, top bar, back button and the animated page area. */
export function AppLayout() {
  const outlet = useOutlet();
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();
  const home = ROLE_HOME[useUser().role];
  // back to the previous page; home if this one was opened directly
  const goBack = () => (window.history.state?.idx > 0 ? navigate(-1) : navigate(home));

  // Warm the lazy chunk while the browser is idle, so headings animate at once.
  useEffect(() => {
    preloadGsap();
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
        <TopBar onMenu={() => setMenuOpen(true)} />
        <main id="main" className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-7 sm:px-6 lg:px-10 lg:py-10">
          {pathname !== home && (
            <div className="mb-5">
              <AamwalaButton variant="ghost" size="sm" icon={<ArrowLeft className="size-4" />} onClick={goBack}>
                Back
              </AamwalaButton>
            </div>
          )}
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
          <span aria-hidden="true" className="h-px w-8 bg-gradient-to-l from-transparent to-gold/60" />
        </footer>
      </div>
    </div>
  );
}
