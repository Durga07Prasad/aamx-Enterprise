import { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useInView } from 'motion/react';
import { Eye, Layers, Pencil, Plus, Printer, Search, Settings2, Trash, X } from 'lucide-react';
import { useUser } from '../../../auth/AuthContext';
import { authService } from '../../../auth/authService';
import { describeSaveError, useCollection, useSetting } from '../../../data/db';
import { voucherSettings, vouchersRepo } from '../../../data/repos';
import { VOUCHER_TYPES, type Voucher, type VoucherSettings } from '../../../data/types';
import { DetailList, EmptyState, PageHeader, Panel, StatusPill } from '../../../components/ui/layout';
import { AamwalaButton } from '../../../components/ui/AamwalaButton';
import { Sheet } from '../../../components/ui/Sheet';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog';
import { SelectInput } from '../../../components/ui/form';
import { useToast } from '../../../components/ui/Toast';
import { usePrint } from '../../../components/ui/Print';
import { amountInWords, formatDate, formatINR, formatINRWhole } from '../../../lib/format';
import { useCountUp } from '../../../lib/hooks';
import { modulePath } from '../../../lib/modules';
import { ease, fadeUp, stagger } from '../../../lib/motion';
import { moduleCrumbs } from '../shared';
import type { ModuleProps } from '../types';
import { VOUCHER_ACCENT, VOUCHER_ICON, describeVoucher } from './voucherMeta';
import { VoucherDocument } from './VoucherDocument';
import { VoucherForm } from './VoucherForm';
import type { LucideIcon } from 'lucide-react';

function SummaryBox({ label, amount, count, icon: Icon, accent, highlight }: { label: string; amount: number; count: number; icon: LucideIcon; accent: string; highlight?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true });
  const shown = useCountUp(amount, inView, 1.2);
  return (
    <motion.div
      ref={ref}
      variants={fadeUp}
      className={
        highlight
          ? 'relative overflow-hidden rounded-[22px] border border-gold/50 p-5 text-cream shadow-[0_20px_40px_-24px_rgba(20,56,32,.9)]'
          : 'glass relative overflow-hidden rounded-[22px] p-5'
      }
      style={highlight ? { background: 'linear-gradient(135deg,#1F4D2B,#143820)' } : undefined}
    >
      <div className="flex items-start justify-between gap-3">
        <span
          className="grid size-10 place-items-center rounded-xl border"
          style={highlight ? { borderColor: 'rgba(234,215,166,.4)', color: '#EAD7A6' } : { borderColor: `${accent}55`, background: `${accent}14`, color: '#1F4D2B' }}
        >
          <Icon className="size-[19px]" />
        </span>
        <span
          className={highlight ? 'rounded-full bg-white/10 px-2.5 py-1 text-[11.5px] font-extrabold text-gold-soft' : 'rounded-full bg-ink/[0.05] px-2.5 py-1 text-[11.5px] font-extrabold text-ink-soft'}
        >
          {count} {count === 1 ? 'voucher' : 'vouchers'}
        </span>
      </div>
      <p className={highlight ? 'mt-4 text-[12.5px] font-bold uppercase tracking-[0.12em] text-gold-soft' : 'mt-4 text-[12.5px] font-bold uppercase tracking-[0.12em] text-ink-soft'}>
        {label}
      </p>
      <p className="mt-1 font-display text-[26px] font-semibold leading-none tabular">
        <span className="sr-only">{formatINRWhole(amount)}</span>
        <span aria-hidden="true">{formatINRWhole(shown)}</span>
      </p>
      <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[3px]" style={{ background: accent, opacity: highlight ? 0.8 : 0.55 }} />
    </motion.div>
  );
}

function AccessPicker({
  label,
  description,
  value,
  onChange,
}: {
  label: string;
  description: string;
  value: string[];
  onChange: (ids: string[]) => void;
}) {
  const staff = useMemo(() => authService.listStaff().filter((s) => s.role !== 'super_admin'), []);
  const available = staff.filter((s) => !value.includes(s.employeeId));
  const selectId = `access-${label.replace(/\s+/g, '-').toLowerCase()}`;
  return (
    <div className="rounded-2xl border border-gold/30 bg-white/55 p-5">
      <h3 className="font-display text-[18px] font-semibold text-ink">{label}</h3>
      <p className="mb-4 text-[13px] font-medium text-ink-soft">{description}</p>
      <label htmlFor={selectId} className="mb-1.5 block text-[13px] font-bold text-ink">
        Add an employee ID
      </label>
      <SelectInput
        id={selectId}
        value=""
        placeholder={available.length ? 'Choose an employee' : 'Everyone already has access'}
        options={available.map((s) => ({ value: s.employeeId, label: `${s.employeeId} — ${s.name}` }))}
        onChange={(e) => e.target.value && onChange([...value, e.target.value])}
      />
      <ul className="mt-4 flex flex-wrap gap-2" aria-label={`${label} list`}>
        <li className="inline-flex items-center gap-2 rounded-full border border-gold/50 bg-ivory px-3 py-1.5 text-[12.5px] font-bold text-gold-deep">
          Super Admin · always
        </li>
        <AnimatePresence initial={false}>
          {value.map((idv) => {
            const s = staff.find((x) => x.employeeId === idv);
            return (
              <motion.li
                key={idv}
                layout
                initial={{ opacity: 0, scale: 0.85 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.85 }}
                className="inline-flex items-center gap-2 rounded-full border border-leaf/25 bg-leaf/[0.07] py-1 pl-3 pr-1 text-[12.5px] font-bold text-leaf"
              >
                {idv}
                {s ? ` · ${s.name}` : ''}
                <button
                  type="button"
                  aria-label={`Remove ${idv}`}
                  onClick={() => onChange(value.filter((x) => x !== idv))}
                  className="focus-ring grid size-6 place-items-center rounded-full hover:bg-leaf/15"
                >
                  <X className="size-3.5" />
                </button>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ul>
    </div>
  );
}

export default function VoucherManagementPage({ mod }: ModuleProps) {
  const user = useUser();
  const toast = useToast();
  const vouchers = useCollection(vouchersRepo);
  const settings = useSetting(voucherSettings);
  const { print, portal } = usePrint();
  const staff = useMemo(() => authService.listStaff(), []);

  const [query, setQuery] = useState('');
  const [viewing, setViewing] = useState<Voucher | null>(null);
  const [editing, setEditing] = useState<Voucher | null>(null);
  const [deleting, setDeleting] = useState<Voucher | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsDraft, setSettingsDraft] = useState<VoucherSettings>(settings);
  const [savingSettings, setSavingSettings] = useState(false);
  const [removing, setRemoving] = useState(false);

  const isOwner = user.role === 'super_admin';
  const canEdit = isOwner || settings.editAccess.includes(user.employeeId);
  const canDelete = isOwner || settings.deleteAccess.includes(user.employeeId);

  const totals = VOUCHER_TYPES.map((t) => {
    const list = vouchers.filter((v) => v.type === t);
    return { type: t, amount: list.reduce((s, v) => s + v.amount, 0), count: list.length };
  });
  const grand = vouchers.reduce((s, v) => s + v.amount, 0);

  const q = query.trim().toLowerCase();
  const rows = [...vouchers]
    .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))
    .filter((v) => !q || v.id.toLowerCase().includes(q));

  const nameOf = (employeeId: string) => staff.find((s) => s.employeeId === employeeId)?.name ?? employeeId;

  return (
    <motion.div variants={stagger(0.06)} initial="hidden" animate="show">
      <PageHeader
        crumbs={moduleCrumbs(user.role, mod)}
        title="Voucher Management"
        description="Every voucher, by category. Search by voucher number, open any voucher to view or print it, and edit or delete it if you have access."
        aside={
          <div className="flex flex-wrap gap-3">
            {isOwner && (
              <AamwalaButton
                variant="gold"
                icon={<Settings2 className="size-[18px]" />}
                onClick={() => {
                  setSettingsDraft(settings);
                  setSettingsOpen(true);
                }}
              >
                Voucher settings
              </AamwalaButton>
            )}
            <AamwalaButton to={modulePath('new-voucher')} variant="primary" icon={<Plus className="size-[18px]" />}>
              New voucher
            </AamwalaButton>
          </div>
        }
      />

      <motion.section variants={stagger(0.05)} aria-label="Totals by voucher type" className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryBox label="All vouchers" amount={grand} count={vouchers.length} icon={Layers} accent="#F4A300" highlight />
        {totals.map((t) => (
          <SummaryBox key={t.type} label={t.type} amount={t.amount} count={t.count} icon={VOUCHER_ICON[t.type]} accent={VOUCHER_ACCENT[t.type]} />
        ))}
      </motion.section>

      <motion.div variants={fadeUp} className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-sm">
          <Search aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-gold-deep" />
          <label htmlFor="voucher-search" className="sr-only">
            Find by voucher number
          </label>
          <input
            id="voucher-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Find by voucher number"
            className="h-12 w-full rounded-full border border-[#E6D6B4] bg-white/80 pl-11 pr-4 text-[15px] font-medium text-ink outline-none transition placeholder:text-ink-soft/60 hover:border-gold/70 focus:border-gold focus:shadow-[0_0_0_4px_rgba(201,162,75,.26)]"
          />
        </div>
        <p className="text-[13px] font-semibold text-ink-soft">
          {rows.length} of {vouchers.length} vouchers
          {!canEdit && !canDelete && ' · view only'}
        </p>
      </motion.div>

      <Panel bodyClassName="p-2 sm:p-3">
        <div className="hidden grid-cols-[130px_110px_1fr_130px_150px] gap-4 px-4 pb-2 pt-2 text-[11.5px] font-extrabold uppercase tracking-[0.14em] text-ink-soft lg:grid">
          <span>Voucher no.</span>
          <span>Date</span>
          <span>Description</span>
          <span className="text-right">Amount</span>
          <span className="text-right">Actions</span>
        </div>
        {rows.length === 0 ? (
          <EmptyState
            title={q ? 'No voucher with that number' : 'No vouchers yet'}
            body={q ? `Nothing matches “${query}”.` : 'Vouchers you record will be listed here.'}
          />
        ) : (
          <ul>
            <AnimatePresence initial={false}>
              {rows.map((v) => {
                const Icon = VOUCHER_ICON[v.type];
                return (
                  <motion.li
                    key={v.id}
                    layout
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: -24 }}
                    transition={{ duration: 0.4, ease }}
                    className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 rounded-2xl border border-transparent px-4 py-3.5 transition-colors hover:border-gold/25 hover:bg-white/60 lg:grid-cols-[130px_110px_1fr_130px_150px]"
                  >
                    <span className="font-display text-[16px] font-semibold tabular text-leaf">{v.id}</span>
                    <span className="text-right text-[13px] font-semibold text-ink-soft lg:text-left">{formatDate(v.date)}</span>
                    <div className="col-span-2 flex min-w-0 items-center gap-3 lg:col-span-1">
                      <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-gold/35 bg-cream text-leaf">
                        <Icon className="size-[17px]" />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-[14.5px] font-bold text-ink">{v.paidTo}</span>
                        <span className="block truncate text-[12.5px] font-semibold text-ink-soft">
                          {v.type}
                          {v.particulars ? ` · ${v.particulars}` : ''} · {v.mode}
                        </span>
                      </span>
                    </div>
                    <span className="font-display text-[17px] font-semibold tabular text-ink lg:text-right">{formatINR(v.amount)}</span>
                    <div className="flex justify-end gap-2">
                      <AamwalaButton size="icon" variant="ghost" aria-label={`View voucher ${v.id}`} title="View" onClick={() => setViewing(v)}>
                        <Eye className="size-[18px]" />
                      </AamwalaButton>
                      {canEdit && (
                        <AamwalaButton size="icon" variant="ghost" aria-label={`Edit voucher ${v.id}`} title="Edit" onClick={() => setEditing(v)}>
                          <Pencil className="size-[17px]" />
                        </AamwalaButton>
                      )}
                      {canDelete && (
                        <AamwalaButton size="icon" variant="danger" aria-label={`Delete voucher ${v.id}`} title="Delete" onClick={() => setDeleting(v)}>
                          <Trash className="size-[17px]" />
                        </AamwalaButton>
                      )}
                    </div>
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ul>
        )}
      </Panel>

      {/* View */}
      <Sheet
        open={!!viewing}
        onClose={() => setViewing(null)}
        title={viewing ? `Voucher ${viewing.id}` : ''}
        subtitle={viewing && describeVoucher(viewing)}
        footer={
          viewing && (
            <>
              <AamwalaButton variant="ghost" icon={<X className="size-4" />} onClick={() => setViewing(null)}>
                Close
              </AamwalaButton>
              <AamwalaButton
                variant="primary"
                icon={<Printer className="size-[18px]" />}
                onClick={() => print(<VoucherDocument voucher={viewing} preparedBy={nameOf(viewing.createdBy)} />)}
              >
                Print / PDF
              </AamwalaButton>
            </>
          )
        }
      >
        {viewing && (
          <>
            <div className="mb-5 rounded-[22px] border border-gold/50 bg-[linear-gradient(135deg,#FFF3D6,#FFE2A3)] p-5">
              <p className="text-[11.5px] font-extrabold uppercase tracking-[0.18em] text-gold-deep">Amount paid</p>
              <p className="mt-1 font-display text-[34px] font-semibold leading-none tabular text-ink">{formatINR(viewing.amount)}</p>
              <p className="mt-2 text-[13px] font-semibold italic text-ink-soft">{amountInWords(viewing.amount)}</p>
            </div>
            <DetailList
              items={[
                { label: 'Voucher number', value: viewing.id },
                { label: 'Transaction date', value: formatDate(viewing.date) },
                { label: 'Voucher type', value: viewing.type },
                { label: 'Payment mode', value: <StatusPill tone="green">{viewing.mode}</StatusPill> },
                { label: 'Paid to', value: viewing.paidTo, wide: true },
                ...(viewing.particulars ? [{ label: 'Particulars', value: viewing.particulars, wide: true }] : []),
                ...(viewing.refId ? [{ label: 'Linked record', value: viewing.refId }] : []),
                { label: 'Recorded by', value: `${nameOf(viewing.createdBy)} (${viewing.createdBy})` },
                { label: 'Recorded on', value: formatDate(viewing.createdAt) },
                ...(viewing.updatedAt ? [{ label: 'Last edited', value: formatDate(viewing.updatedAt) }] : []),
              ]}
            />
          </>
        )}
      </Sheet>

      {/* Edit */}
      <Sheet open={!!editing} onClose={() => setEditing(null)} title={editing ? `Edit voucher ${editing.id}` : ''} subtitle="Changes are saved to every record." size="lg">
        {editing && <VoucherForm key={editing.id} initial={editing} plain onCancel={() => setEditing(null)} onSaved={() => setEditing(null)} />}
      </Sheet>

      {/* Settings (Super Admin) */}
      <Sheet
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        title="Voucher settings"
        subtitle="Choose which employees may edit or delete vouchers."
        footer={
          <>
            <AamwalaButton variant="ghost" onClick={() => setSettingsOpen(false)}>
              Cancel
            </AamwalaButton>
            <AamwalaButton
              variant="primary"
              loading={savingSettings}
              onClick={async () => {
                setSavingSettings(true);
                try {
                  await voucherSettings.set(settingsDraft);
                  setSettingsOpen(false);
                  toast({ title: 'Voucher access saved' });
                } catch (err) {
                  toast({ tone: 'error', title: 'Could not save', description: describeSaveError(err) });
                } finally {
                  setSavingSettings(false);
                }
              }}
            >
              Save settings
            </AamwalaButton>
          </>
        }
      >
        <div className="space-y-5">
          <AccessPicker
            label="Edit access"
            description="These employees can change any voucher."
            value={settingsDraft.editAccess}
            onChange={(ids) => setSettingsDraft((d) => ({ ...d, editAccess: ids }))}
          />
          <AccessPicker
            label="Delete access"
            description="These employees can delete vouchers from every record."
            value={settingsDraft.deleteAccess}
            onChange={(ids) => setSettingsDraft((d) => ({ ...d, deleteAccess: ids }))}
          />
          <p className="text-[12.5px] font-semibold text-ink-soft">
            The server must enforce these rules too; the app only hides the buttons.
          </p>
        </div>
      </Sheet>

      <ConfirmDialog
        open={!!deleting}
        title={`Delete voucher ${deleting?.id ?? ''}?`}
        body={
          <>
            {deleting && (
              <>
                <strong className="text-ink">{formatINR(deleting.amount)}</strong> · {describeVoucher(deleting)}
                <br />
              </>
            )}
            It will be removed from the entire database. This can’t be undone.
          </>
        }
        busy={removing}
        onCancel={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          setRemoving(true);
          try {
            await vouchersRepo.remove(deleting.id);
            toast({ title: `Voucher ${deleting.id} deleted`, tone: 'info' });
          } catch (err) {
            toast({ tone: 'error', title: 'Could not delete', description: describeSaveError(err) });
          } finally {
            setRemoving(false);
            setDeleting(null);
          }
        }}
      />

      {portal}
    </motion.div>
  );
}
