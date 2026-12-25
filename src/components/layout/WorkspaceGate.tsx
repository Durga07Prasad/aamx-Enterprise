import { useEffect, useState, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { LogOut, RotateCw } from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import { isWorkspaceReady, loadWorkspace } from '../../data/workspace';
import { fadeUp, stagger } from '../../lib/motion';
import { AamwalaButton } from '../ui/AamwalaButton';

type Status = 'loading' | 'ready' | 'error';

/** Shows `fallback` until the signed-in user's records have loaded from the database. */
export function WorkspaceGate({ children, fallback }: { children: ReactNode; fallback: ReactNode }) {
  const { user, logout } = useAuth();
  const userId = user?.id ?? '';
  const [state, setState] = useState<{ userId: string; status: Status }>(() => ({
    userId,
    status: isWorkspaceReady(userId) ? 'ready' : 'loading',
  }));
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!userId) return;
    let alive = true;
    loadWorkspace(userId).then(
      () => alive && setState({ userId, status: 'ready' }),
      () => alive && setState({ userId, status: 'error' }),
    );
    return () => {
      alive = false;
    };
  }, [userId, attempt]);

  const status: Status = state.userId === userId ? state.status : 'loading';
  if (status === 'ready') return <>{children}</>;
  if (status === 'loading') return <>{fallback}</>;

  return (
    <main className="paper grid min-h-dvh place-items-center px-4 py-10">
      <motion.div
        variants={stagger(0.08)}
        initial="hidden"
        animate="show"
        className="flex max-w-md flex-col items-center text-center"
        role="alert"
      >
        <motion.p variants={fadeUp} className="text-[12px] font-extrabold uppercase tracking-[0.3em] text-gold-deep">
          Connection problem
        </motion.p>
        <motion.h1 variants={fadeUp} className="mt-2 font-display text-[34px] font-semibold leading-tight text-ink">
          We couldn’t load your workspace.
        </motion.h1>
        <motion.p variants={fadeUp} className="mt-3 text-[15px] font-medium text-ink-soft">
          Check your internet connection and try again. Nothing you saved earlier is lost.
        </motion.p>
        <motion.div variants={fadeUp} className="mt-7 flex flex-wrap justify-center gap-3">
          <AamwalaButton
            variant="primary"
            icon={<RotateCw className="size-[18px]" />}
            onClick={() => {
              setState({ userId, status: 'loading' });
              setAttempt((n) => n + 1);
            }}
          >
            Try again
          </AamwalaButton>
          <AamwalaButton variant="ghost" icon={<LogOut className="size-[18px]" />} onClick={() => void logout()}>
            Sign out
          </AamwalaButton>
        </motion.div>
      </motion.div>
    </main>
  );
}
