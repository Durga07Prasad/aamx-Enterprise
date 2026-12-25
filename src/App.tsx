import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router';
import { MotionConfig } from 'motion/react';
import { AuthProvider } from './auth/AuthContext';
import { HomeRedirect, RequireAuth, RequireRole } from './auth/guards';
import { SplitTransitionProvider } from './components/effects/MangoSplitTransition';
import { SceneProvider } from './components/scene/SceneContext';
import { ToastProvider } from './components/ui/Toast';
import { RipeningLoader } from './components/ui/RipeningLoader';
import LoginPage from './pages/LoginPage';
import NotFoundPage from './pages/NotFoundPage';

// The signed-in shell (sidebar, top bar, module icons) loads after sign-in, keeping the login page light.
const AppLayout = lazy(() => import('./components/layout/AppLayout').then((m) => ({ default: m.AppLayout })));
const SuperAdminPage = lazy(() => import('./pages/SuperAdminPage'));
const AdminPage = lazy(() => import('./pages/AdminPage'));
const UserDashboardPage = lazy(() => import('./pages/UserDashboardPage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const ModulePage = lazy(() => import('./pages/modules/ModulePage'));

function FullPageLoader() {
  return (
    <div className="paper grid min-h-dvh place-items-center">
      <RipeningLoader size={72} label="Loading AamX Enterprises" caption="Ripening" />
    </div>
  );
}

export default function App() {
  return (
    // reducedMotion="user": with prefers-reduced-motion, Motion skips transform
    // animations and keeps opacity fades. CSS animations are handled in index.css.
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <SceneProvider>
        <AuthProvider>
          <ToastProvider>
            <SplitTransitionProvider>
              <Suspense fallback={<FullPageLoader />}>
                <Routes>
                  <Route path="/" element={<HomeRedirect />} />
                  <Route path="/login" element={<LoginPage />} />
                  <Route
                    element={
                      <RequireAuth>
                        <AppLayout />
                      </RequireAuth>
                    }
                  >
                    <Route
                      path="/super-admin"
                      element={
                        <RequireRole role="super_admin">
                          <SuperAdminPage />
                        </RequireRole>
                      }
                    />
                    <Route
                      path="/admin"
                      element={
                        <RequireRole role="admin">
                          <AdminPage />
                        </RequireRole>
                      }
                    />
                    <Route
                      path="/dashboard"
                      element={
                        <RequireRole role="user">
                          <UserDashboardPage />
                        </RequireRole>
                      }
                    />
                    <Route path="/modules/:slug" element={<ModulePage />} />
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
