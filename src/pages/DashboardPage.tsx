import { useUser } from '../auth/AuthContext';
import { ROLE_META } from '../auth/roles';
import { ModuleGrid } from '../components/dashboard/ModuleGrid';

/** Every role's home: the modules it may open, starting with New entries. */
export default function DashboardPage() {
  const user = useUser();

  return (
    <>
      <h1 className="sr-only">{ROLE_META[user.role].badge} dashboard</h1>
      <ModuleGrid role={user.role} />
    </>
  );
}
