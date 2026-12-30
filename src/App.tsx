import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { MotionConfig } from 'motion/react';
import { AuthProvider } from './auth/AuthContext';
import { HomeRedirect, RequireAuth, RequireRole } from './auth/guards';
import { SplitTransitionProvider } from './components/effects/MangoSplitTransition';
import { WorkspaceGate } from './components/layout/WorkspaceGate';
import { SceneProvider } from './components/scene/SceneContext';
import { ToastProvider } from './components/ui/Toast';
import { RipeningLoader } from './components/ui/RipeningLoader';
import LoginPage from './pages/LoginPage';
import NotFoundPage from './pages/NotFoundPage';
import { isSupabaseConfigured } from './lib/supabase';

// The signed-in shell (sidebar, top bar, module icons) loads after sign-in, keeping the login page light.
const AppLayout = lazy(() => import('./components/layout/AppLayout').then((m) => ({ default: m.AppLayout })));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const ModulePage = lazy(() => import('./pages/modules/ModulePage'));

function FullPageLoader() {
  return (
    <div className="paper grid min-h-dvh place-items-center">
      <RipeningLoader size={72} label="Loading AamX Enterprises" caption="Ripening" />
    </div>
  );
}

/** Shown when .env.local is missing (see .env.example and README → Backend). */
function NotConfigured() {
  return (
    <main className="paper grid min-h-dvh place-items-center px-4 text-center">
      <div className="max-w-md">
        <h1 className="font-display text-[30px] font-semibold text-ink">Database not connected</h1>
        <p className="mt-3 text-[15px] font-medium text-ink-soft">
          Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env.local (copy .env.example), then restart the
          dev server.
        </p>
      </div>
    </main>
  );
}

export default function App() {
  if (!isSupabaseConfigured) return <NotConfigured />;
  return (
    // reducedMotion="user": with prefers-reduced-motion, Motion skips transform
    // animations and keeps opacity fades. CSS animations are handled in index.css.
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <SceneProvider>
        <AuthProvider fallback={<FullPageLoader />}>
          <ToastProvider>
            <SplitTransitionProvider>
              <Suspense fallback={<FullPageLoader />}>
                <Routes>
                  <Route path="/" element={<HomeRedirect />} />
                  <Route path="/login" element={<LoginPage />} />
                  <Route
                    element={
                      <RequireAuth>
                        <WorkspaceGate fallback={<FullPageLoader />}>
                          <AppLayout />
                        </WorkspaceGate>
                      </RequireAuth>
                    }
                  >
                    <Route
                      path="/super-admin"
                      element={
                        <RequireRole role="super_admin">
                          <DashboardPage />
                        </RequireRole>
                      }
                    />
                    <Route
                      path="/admin"
                      element={
                        <RequireRole role="admin">
                          <DashboardPage />
                        </RequireRole>
                      }
                    />
                    <Route
                      path="/dashboard"
                      element={
                        <RequireRole role="user">
                          <DashboardPage />
                        </RequireRole>
                      }
                    />
                    <Route path="/modules/:slug" element={<ModulePage />} />
                    <Route path="/analytics" element={<Navigate to="/modules/business-analytics" replace />} />
                    <Route path="/data" element={<Navigate to="/modules/backup" replace />} />
                    <Route path="/profile" element={<ProfilePage />} />
                  </Route>
                  <Route path="*" element={<NotFoundPage />} />
                </Routes>
              </Suspense>
            </SplitTransitionProvider>
          </ToastProvider>
        </AuthProvider>
        </SceneProvider>
      </BrowserRouter>
    </MotionConfig>
  );
}
