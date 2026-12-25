import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Ban, Eye, RotateCcw, Search, Trash, UserCheck, UserX } from 'lucide-react';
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
import { Field, Segmented, TextArea } from '../../../components/ui/form';
import { DetailList, EmptyState, PageHeader, Panel, StatusPill } from '../../../components/ui/layout';
import { Sheet } from '../../../components/ui/Sheet';
import { useToast } from '../../../components/ui/Toast';
import { formatDate, formatTime } from '../../../lib/format';
import { ease, fadeUp, stagger } from '../../../lib/motion';
import { moduleCrumbs } from '../shared';
import type { ModuleProps } from '../types';

const STATUS: Record<AccountStatus, { tab: string; pill: string; tone: 'green' | 'grey' | 'amber' | 'red' }> = {
  pending: { tab: 'Pending', pill: 'Awaiting approval', tone: 'amber' },
  approved: { tab: 'Active', pill: 'Active', tone: 'green' },
  disabled: { tab: 'Disabled', pill: 'Disabled', tone: 'grey' },
  rejected: { tab: 'Rejected', pill: 'Rejected', tone: 'red' },
};
const TABS: AccountStatus[] = ['pending', 'approved', 'disabled', 'rejected'];

const EMPTY_COPY: Record<AccountStatus, { title: string; body: string }> = {
  pending: {
    title: 'No requests waiting',
    body: 'When someone asks for an Admin or Team account from the sign-in page, their request appears here for you to approve.',
  },
  approved: { title: 'No active accounts', body: 'Approved accounts appear here.' },
  disabled: { title: 'No disabled accounts', body: 'Accounts you disable appear here and can be restored at any time.' },
  rejected: { title: 'No rejected requests', body: 'Requests you reject appear here. You can still approve them later.' },
};

const when = (iso: string) => `${formatDate(iso)}, ${formatTime(new Date(iso))}`;

/** Newest requests first while pending; everything else by employee ID, then name. */
function sortFor(status: AccountStatus) {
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

  const counts = useMemo(() => {
    const c: Record<AccountStatus, number> = { pending: 0, approved: 0, disabled: 0, rejected: 0 };
    accounts.forEach((a) => c[a.status]++);
    return c;
  }, [accounts]);

  const [tab, setTab] = useState<AccountStatus>(() => (counts.pending > 0 ? 'pending' : 'approved'));
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [grantRole, setGrantRole] = useState<RequestableRole>('user');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState<null | 'approve' | 'reject' | 'disable' | 'restore' | 'delete'>(null);
  const [confirm, setConfirm] = useState<null | 'disable' | 'delete'>(null);

  // Always read the live record, so the sheet reflects changes from other tabs.
  const open = accounts.find((a) => a.id === openId) ?? null;

  const q = query.trim().toLowerCase();
  const rows = useMemo(
    () =>
      accounts
        .filter((a) => a.status === tab)
        .filter((a) => !q || [a.name, a.email, a.mobile, a.employeeId].some((v) => v.toLowerCase().includes(q)))
        .sort(sortFor(tab)),
    [accounts, tab, q],
  );

  const reviewerName = (employeeId?: string) => {
    if (!employeeId) return '';
    const r = accounts.find((a) => a.employeeId === employeeId);
    return r ? `${r.name} (${employeeId})` : employeeId;
  };

  const openSheet = (a: AccountSummary) => {
    setOpenId(a.id);
    setGrantRole(a.requestedRole === 'admin' ? 'admin' : 'user');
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

  const canDisable = (a: AccountSummary) => a.status === 'approved' && a.role !== 'super_admin' && a.id !== me.id;

  return (
    <motion.div variants={stagger(0.07)} initial="hidden" animate="show">
      <PageHeader
        crumbs={moduleCrumbs(me.role, mod)}
        title="Accounts & Approvals"
        description="New Admin and Team accounts can’t sign in until you approve them. Review each request, choose the role it gets, and disable access whenever someone leaves."
      />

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
          <span>{tab === 'pending' || tab === 'rejected' ? 'Asked for' : 'Role'}</span>
          <span>{tab === 'pending' ? 'Requested' : 'Status'}</span>
          <span className="text-right">Actions</span>
        </div>
        {rows.length === 0 ? (
          <EmptyState
            title={q ? 'No matching accounts' : EMPTY_COPY[tab].title}
            body={q ? `Nothing in ${STATUS[tab].tab.toLowerCase()} matches “${query}”.` : EMPTY_COPY[tab].body}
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
                    <RolePill role={tab === 'pending' || tab === 'rejected' ? a.requestedRole : a.role} />
                  </span>
                  <span className="text-[13px] font-semibold text-ink-soft">
                    {tab === 'pending' ? when(a.requestedAt) : <StatusPill tone={STATUS[a.status].tone}>{STATUS[a.status].pill}</StatusPill>}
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
              <StatusPill tone={STATUS[open.status].tone}>{STATUS[open.status].pill}</StatusPill>
              {open.status === 'approved' && <RolePill role={open.role} />}
            </div>

            <DetailList
              items={[
                { label: 'Full name', value: open.name },
                { label: 'Email address', value: open.email },
                { label: 'Mobile number', value: open.mobile },
                { label: 'Asked for', value: ROLE_META[open.requestedRole].label },
                {
                  label: 'Employee ID',
                  value: open.employeeId || (
                    <span className="text-ink-soft">Issued on approval ({authService.peekNextEmployeeId()})</span>
                  ),
                },
                { label: 'Requested on', value: when(open.requestedAt) },
                ...(open.reviewedAt
                  ? [
                      { label: 'Last decision', value: `${STATUS[open.status].pill} · ${when(open.reviewedAt)}` },
                      { label: 'Decided by', value: reviewerName(open.reviewedBy) },
                    ]
                  : []),
                ...(open.reviewNote ? [{ label: 'Reason given', value: open.reviewNote, wide: true }] : []),
              ]}
            />

            {(open.status === 'pending' || open.status === 'rejected') && (
              <div className="mt-6 space-y-5 rounded-2xl border border-gold/35 bg-ivory/70 p-5">
                <div>
                  <p className="mb-2 text-[13.5px] font-bold text-ink">Approve as</p>
                  <Segmented
                    id="grant-role"
                    label="Approve as"
                    value={grantRole}
                    onChange={setGrantRole}
                    options={REQUESTABLE_ROLES.map((r) => ({ value: r, label: ROLE_META[r].label, tone: ROLE_META[r].accentText }))}
                  />
                  {grantRole !== open.requestedRole && (
                    <p className="mt-2 text-[12.5px] font-semibold text-[#7A4B00]">
                      They asked for {ROLE_META[open.requestedRole].label}. They’ll get {ROLE_META[grantRole].label} access instead.
                    </p>
                  )}
                  <p className="mt-2 text-[12.5px] font-medium text-ink-soft">
                    {grantRole === 'admin'
                      ? 'Admins can add entries and open management, ledgers and reports.'
                      : 'Team members can add new entries only.'}
                  </p>
                </div>
                {open.status === 'pending' && (
                  <Field
                    id="reject-reason"
                    label="Reason, if you reject"
                    optional
                    hint="Shown to them when they try to sign in."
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

            {open.status === 'approved' && !canDisable(open) && (
              <p className="mt-5 text-[13px] font-medium text-ink-soft">
                {open.id === me.id ? 'This is your own account.' : 'Super Admin accounts can’t be disabled here.'}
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
            {canDisable(open) && (
              <AamwalaButton variant="danger" icon={<Ban className="size-4" />} disabled={anyBusy} onClick={() => setConfirm('disable')}>
                Disable access
              </AamwalaButton>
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

