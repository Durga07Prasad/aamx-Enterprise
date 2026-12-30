import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeftRight, Ban, Eye, RotateCcw, Search, Trash, UserCheck, UserX } from 'lucide-react';
import { useAccounts, useUser } from '../../../auth/AuthContext';
import {
  AuthError,
  authService,
  REQUESTABLE_ROLES,
  type AccountStatus,
  type AccountSummary,
  type RequestableRole,
} from '../../../auth/authService';
import { ROLE_META } from '../../../auth/roles';
import { ROLE_ICON } from '../../../components/brand/icons';
import { AamwalaButton } from '../../../components/ui/AamwalaButton';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog';
import { Field, Segmented, SelectInput, TextArea } from '../../../components/ui/form';
import { DetailList, EmptyState, PageHeader, Panel, StatusPill } from '../../../components/ui/layout';
import { Sheet } from '../../../components/ui/Sheet';
import { useToast } from '../../../components/ui/Toast';
import { formatDate, formatTime } from '../../../lib/format';
import { useNow } from '../../../lib/hooks';
import { ease, fadeUp, stagger } from '../../../lib/motion';
import { CreditApprovals } from '../invoices/CreditApprovals';
import { moduleCrumbs } from '../shared';
import type { ModuleProps } from '../types';

/** Approved accounts show as Active while signed in, Inactive once logged out. */
type View = 'pending' | 'active' | 'inactive' | 'disabled' | 'rejected';
const viewOf = (a: AccountSummary): View =>
  a.status !== 'approved' ? a.status : authService.isOnline(a) ? 'active' : 'inactive';

const STATUS: Record<View, { tab: string; pill: string; tone: 'green' | 'grey' | 'amber' | 'red' }> = {
  pending: { tab: 'Pending', pill: 'Awaiting approval', tone: 'amber' },
  active: { tab: 'Active', pill: 'Active', tone: 'green' },
  inactive: { tab: 'Inactive', pill: 'Inactive', tone: 'grey' },
  disabled: { tab: 'Disabled', pill: 'Disabled', tone: 'grey' },
  rejected: { tab: 'Rejected', pill: 'Rejected', tone: 'red' },
};
const TABS: View[] = ['pending', 'active', 'inactive', 'disabled', 'rejected'];
/** What the last decision on an account was. */
const DECISION: Record<AccountStatus, string> = { pending: 'Requested', approved: 'Approved', disabled: 'Disabled', rejected: 'Rejected' };

const EMPTY_TITLE: Record<View, string> = {
  pending: 'No requests waiting',
  active: 'Nobody is active',
  inactive: 'No inactive accounts',
  disabled: 'No disabled accounts',
  rejected: 'No rejected requests',
};

const when = (iso: string) => `${formatDate(iso)}, ${formatTime(new Date(iso))}`;

/** Newest requests first while pending; everything else by employee ID, then name. */
function sortFor(status: View) {
  return (a: AccountSummary, b: AccountSummary) =>
    status === 'pending'
      ? b.requestedAt.localeCompare(a.requestedAt)
      : a.employeeId.localeCompare(b.employeeId) || a.name.localeCompare(b.name);
}

function RolePill({ role }: { role: AccountSummary['role'] }) {
  const meta = ROLE_META[role];
  const Icon = ROLE_ICON[role];
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12px] font-bold"
      style={{ borderColor: `${meta.accent}66`, background: meta.tint, color: meta.accentText }}
    >
      <Icon size={13} />
      {meta.label}
    </span>
  );
}

export default function AccountsPage({ mod }: ModuleProps) {
  const me = useUser();
  const toast = useToast();
  const accounts = useAccounts();
  const now = useNow(15_000); // someone who goes quiet moves to Inactive

  const counts = useMemo(() => {
    const c: Record<View, number> = { pending: 0, active: 0, inactive: 0, disabled: 0, rejected: 0 };
    accounts.forEach((a) => c[viewOf(a)]++);
    return c;
  }, [accounts, now]);

  const [tab, setTab] = useState<View>(() => (counts.pending > 0 ? 'pending' : 'active'));
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [grantRole, setGrantRole] = useState<RequestableRole>('user');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState<null | 'approve' | 'role' | 'reject' | 'disable' | 'restore' | 'delete'>(null);
  const [confirm, setConfirm] = useState<null | 'disable' | 'delete'>(null);

  // Always read the live record, so the sheet reflects changes from other tabs.
  const open = accounts.find((a) => a.id === openId) ?? null;

  const q = query.trim().toLowerCase();
  const rows = useMemo(
    () =>
      accounts
        .filter((a) => viewOf(a) === tab)
        .filter((a) => !q || [a.name, a.email, a.mobile, a.employeeId].some((v) => v.toLowerCase().includes(q)))
        .sort(sortFor(tab)),
    [accounts, tab, q, now],
  );

  const reviewerName = (employeeId?: string) => {
    if (!employeeId) return '';
    const r = accounts.find((a) => a.employeeId === employeeId);
    return r ? `${r.name} (${employeeId})` : employeeId;
  };

  const openSheet = (a: AccountSummary) => {
    setOpenId(a.id);
    // An active account starts on its current type; a request starts on User.
    setGrantRole(a.status === 'approved' && a.role === 'admin' ? 'admin' : 'user');
    setReason('');
  };
  const closeSheet = () => {
    if (!busy) setOpenId(null);
  };

  /** Runs a Super Admin action with a loader, a toast and friendly errors. */
  const run = async (kind: NonNullable<typeof busy>, action: () => Promise<unknown>, success: { title: string; description?: string }) => {
    setBusy(kind);
    try {
      await action();
      toast({ ...success, tone: kind === 'approve' || kind === 'restore' ? 'success' : 'info' });
      setConfirm(null);
      setOpenId(null);
    } catch (err) {
      toast({
        title: 'That didn’t work',
        description: err instanceof AuthError && err.detail ? err.detail : 'Please try again.',
        tone: 'error',
      });
    } finally {
      setBusy(null);
    }
  };

  const approve = (a: AccountSummary) =>
    run('approve', () => authService.approveAccount(a.id, grantRole), {
      title: `${a.name} approved`,
      description: `${ROLE_META[grantRole].label} account ${a.employeeId || authService.peekNextEmployeeId()} can now sign in.`,
    });

  const reject = (a: AccountSummary) =>
    run('reject', () => authService.rejectAccount(a.id, reason), {
      title: `Request from ${a.name} rejected`,
      description: 'They’ll see this when they try to sign in.',
    });

  const switchRole = (a: AccountSummary) =>
    run('role', () => authService.changeRole(a.id, grantRole), {
      title: `${a.name} switched to ${ROLE_META[grantRole].label}`,
      description: 'The change applies to their account straight away.',
    });

  // Active Admin and User accounts, never your own: these can be switched or disabled.
  const canManage = (a: AccountSummary) => a.status === 'approved' && a.role !== 'super_admin' && a.id !== me.id;

  return (
    <motion.div variants={stagger(0.07)} initial="hidden" animate="show">
      <PageHeader
        crumbs={moduleCrumbs(me.role, mod)}
        title="Accounts & Approvals"
      />

      {me.role === 'super_admin' && <CreditApprovals />}

      <motion.div variants={fadeUp} className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="overflow-x-auto pb-1">
          <Segmented
            id="account-tabs"
            label="Show accounts"
            value={tab}
            onChange={setTab}
            options={TABS.map((s) => ({
              value: s,
              label: `${STATUS[s].tab} · ${counts[s]}`,
              tone: s === 'pending' ? '#A64B00' : s === 'rejected' ? '#B5381C' : s === 'disabled' ? '#5B4A36' : undefined,
            }))}
          />
        </div>
        <div className="relative w-full lg:max-w-sm">
          <Search aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-gold-deep" />
          <label htmlFor="acct-search" className="sr-only">
            Search accounts
          </label>
          <input
            id="acct-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name, email, mobile or ID"
            className="h-12 w-full rounded-full border border-[#E6D6B4] bg-white/80 pl-11 pr-4 text-[15px] font-medium text-ink outline-none transition placeholder:text-ink-soft/60 hover:border-gold/70 focus:border-gold focus:shadow-[0_0_0_4px_rgba(201,162,75,.26)]"
          />
        </div>
      </motion.div>

      <Panel bodyClassName="p-2 sm:p-3">
        <div className="hidden grid-cols-[minmax(0,1fr)_130px_190px_170px] gap-4 px-4 pb-2 pt-2 text-[11.5px] font-extrabold uppercase tracking-[0.14em] text-ink-soft md:grid">
          <span>Person</span>
          <span>{tab === 'pending' || tab === 'rejected' ? 'Mobile' : 'Role'}</span>
          <span>{tab === 'pending' ? 'Requested' : 'Status'}</span>
          <span className="text-right">Actions</span>
        </div>
        {rows.length === 0 ? (
          <EmptyState
            title={q ? 'No matching accounts' : EMPTY_TITLE[tab]}
          />
        ) : (
          <ul>
            <AnimatePresence initial={false}>
              {rows.map((a) => (
                <motion.li
                  key={a.id}
                  layout
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: -24 }}
                  transition={{ duration: 0.4, ease }}
                  className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 rounded-2xl border border-transparent px-4 py-3.5 transition-colors hover:border-gold/25 hover:bg-white/60 md:grid-cols-[minmax(0,1fr)_130px_190px_170px]"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[15px] font-bold text-ink">
                      {a.name}
                      {a.id === me.id && <span className="ml-2 text-[12px] font-semibold text-ink-soft">(you)</span>}
                    </p>
                    <p className="truncate text-[12.5px] font-semibold text-ink-soft">
                      {a.employeeId ? <span className="tabular text-leaf">{a.employeeId} · </span> : null}
                      {a.email}
                    </p>
                  </div>
                  <span className="justify-self-end md:justify-self-start">
                    {tab === 'pending' || tab === 'rejected' ? (
                      <span className="text-[13px] font-semibold tabular text-ink-soft">{a.mobile}</span>
                    ) : (
                      <RolePill role={a.role} />
                    )}
                  </span>
                  <span className="text-[13px] font-semibold text-ink-soft">
                    {tab === 'pending' ? when(a.requestedAt) : <StatusPill tone={STATUS[viewOf(a)].tone}>{STATUS[viewOf(a)].pill}</StatusPill>}
                  </span>
                  <div className="flex justify-end gap-2">
                    {a.status === 'pending' ? (
                      <AamwalaButton size="sm" variant="primary" icon={<UserCheck className="size-4" />} onClick={() => openSheet(a)}>
                        Review
                      </AamwalaButton>
                    ) : (
                      <AamwalaButton size="sm" variant="ghost" icon={<Eye className="size-4" />} onClick={() => openSheet(a)}>
                        View
                      </AamwalaButton>
                    )}
                  </div>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        )}
      </Panel>

      {/* Review / details */}
      <Sheet
        open={!!open}
        onClose={closeSheet}
        title={open ? (open.status === 'pending' ? `Review ${open.name}` : open.name) : ''}
        subtitle={open && <span className="font-semibold">{open.email}</span>}
        footer={open && sheetActions()}
      >
        {open && (
          <>
            <div className="mb-5 flex flex-wrap items-center gap-2">
              <StatusPill tone={STATUS[viewOf(open)].tone}>{STATUS[viewOf(open)].pill}</StatusPill>
              {open.status === 'approved' && <RolePill role={open.role} />}
            </div>

            <DetailList
              items={[
                { label: 'Full name', value: open.name },
                { label: 'Email address', value: open.email },
                { label: 'Mobile number', value: open.mobile },
                {
                  label: 'Employee ID',
                  value: open.employeeId || (
                    <span className="text-ink-soft">Issued on approval ({authService.peekNextEmployeeId()})</span>
                  ),
                },
                { label: 'Requested on', value: when(open.requestedAt) },
                ...(open.reviewedAt
                  ? [
                      { label: 'Last decision', value: `${DECISION[open.status]} · ${when(open.reviewedAt)}` },
                      { label: 'Decided by', value: reviewerName(open.reviewedBy) },
                    ]
                  : []),
                ...(open.reviewNote ? [{ label: 'Reason given', value: open.reviewNote, wide: true }] : []),
              ]}
            />

            {(open.status === 'pending' || open.status === 'rejected') && (
              <div className="mt-6 space-y-5 rounded-2xl border border-gold/35 bg-ivory/70 p-5">
                <Field id="grant-role" label="Approve as">
                  <SelectInput
                    id="grant-role"
                    value={grantRole}
                    options={REQUESTABLE_ROLES.map((r) => ({ value: r, label: ROLE_META[r].label }))}
                    onChange={(e) => setGrantRole(e.target.value as RequestableRole)}
                  />
                </Field>
                {open.status === 'pending' && (
                  <Field
                    id="reject-reason"
                    label="Reason shown to them, if you reject"
                    optional
                  >
                    <TextArea
                      id="reject-reason"
                      rows={2}
                      maxLength={200}
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="e.g. Please use your company email address"
                    />
                  </Field>
                )}
              </div>
            )}

            {canManage(open) && (
              <div className="mt-6 rounded-2xl border border-gold/35 bg-ivory/70 p-5">
                <Field id="account-role" label="Account type">
                  <SelectInput
                    id="account-role"
                    value={grantRole}
                    options={REQUESTABLE_ROLES.map((r) => ({ value: r, label: ROLE_META[r].label }))}
                    onChange={(e) => setGrantRole(e.target.value as RequestableRole)}
                  />
                </Field>
              </div>
            )}

            {open.status === 'approved' && !canManage(open) && (
              <p className="mt-5 text-[13px] font-medium text-ink-soft">
                {open.id === me.id ? 'This is your own account.' : 'Super Admin accounts can’t be changed here.'}
              </p>
            )}
          </>
        )}
      </Sheet>

      <ConfirmDialog
        open={confirm === 'disable' && !!open}
        title={`Disable ${open?.name ?? ''}?`}
        body={
          <>
            <strong className="text-ink">{open?.name}</strong> will be signed out and won’t be able to sign in. Their
            entries stay. You can restore access at any time from the Disabled tab.
          </>
        }
        icon={<Ban className="size-5" />}
        confirmLabel="Disable access"
        cancelLabel="Cancel"
        busy={busy === 'disable'}
        onCancel={() => setConfirm(null)}
        onConfirm={() =>
          open &&
          run('disable', () => authService.disableAccount(open.id), {
            title: `${open.name} disabled`,
            description: 'They can no longer sign in.',
          })
        }
      />

      <ConfirmDialog
        open={confirm === 'delete' && !!open}
        title="Delete this request?"
        body={
          <>
            The request from <strong className="text-ink">{open?.name}</strong> will be removed for good, and they’ll be
            able to apply again with the same email.
          </>
        }
        confirmLabel="Delete request"
        cancelLabel="Cancel"
        busy={busy === 'delete'}
        onCancel={() => setConfirm(null)}
        onConfirm={() =>
          open && run('delete', () => authService.deleteRequest(open.id), { title: `Request from ${open.name} deleted` })
        }
      />
    </motion.div>
  );

  function sheetActions() {
    if (!open) return null;
    const anyBusy = busy !== null;
    switch (open.status) {
      case 'pending':
        return (
          <>
            <AamwalaButton
              variant="danger"
              icon={<UserX className="size-4" />}
              loading={busy === 'reject'}
              disabled={anyBusy}
              onClick={() => reject(open)}
            >
              Reject
            </AamwalaButton>
            <AamwalaButton
              variant="primary"
              icon={<UserCheck className="size-4" />}
              loading={busy === 'approve'}
              disabled={anyBusy}
              onClick={() => approve(open)}
            >
              Approve as {ROLE_META[grantRole].label}
            </AamwalaButton>
          </>
        );
      case 'rejected':
        return (
          <>
            <AamwalaButton variant="danger" icon={<Trash className="size-4" />} disabled={anyBusy} onClick={() => setConfirm('delete')}>
              Delete request
            </AamwalaButton>
            <AamwalaButton
              variant="primary"
              icon={<UserCheck className="size-4" />}
              loading={busy === 'approve'}
              disabled={anyBusy}
              onClick={() => approve(open)}
            >
              Approve as {ROLE_META[grantRole].label}
            </AamwalaButton>
          </>
        );
      case 'approved':
        return (
          <>
            <AamwalaButton variant="ghost" onClick={closeSheet}>
              Close
            </AamwalaButton>
            {canManage(open) && (
              <>
                <AamwalaButton variant="danger" icon={<Ban className="size-4" />} disabled={anyBusy} onClick={() => setConfirm('disable')}>
                  Disable access
                </AamwalaButton>
                <AamwalaButton
                  variant="primary"
                  icon={<ArrowLeftRight className="size-4" />}
                  loading={busy === 'role'}
                  disabled={anyBusy || grantRole === open.role}
                  onClick={() => switchRole(open)}
                >
                  {grantRole === open.role ? 'Switch account' : `Switch to ${ROLE_META[grantRole].label}`}
                </AamwalaButton>
              </>
            )}
          </>
        );
      case 'disabled':
        return (
          <>
            <AamwalaButton variant="ghost" onClick={closeSheet}>
              Close
            </AamwalaButton>
            <AamwalaButton
              variant="primary"
              icon={<RotateCcw className="size-4" />}
              loading={busy === 'restore'}
              disabled={anyBusy}
              onClick={() =>
                run('restore', () => authService.restoreAccount(open.id), {
                  title: `${open.name} restored`,
                  description: 'They can sign in again.',
                })
              }
            >
              Restore access
            </AamwalaButton>
          </>
        );
    }
  }
}

