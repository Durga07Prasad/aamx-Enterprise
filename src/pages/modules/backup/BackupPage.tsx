import { useCallback, useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Download, FileJson, Lock, RotateCw, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useUser } from '../../../auth/AuthContext';
import { AamwalaButton } from '../../../components/ui/AamwalaButton';
import { PageHeader } from '../../../components/ui/layout';
import { DATA_GROUPS, makeBackup, readRecords, saveFile, type Records, type Row } from '../../../data/backup';
import { cn } from '../../../lib/cn';
import { formatDate, formatNumber } from '../../../lib/format';
import { fadeUp, stagger } from '../../../lib/motion';
import { moduleCrumbs } from '../shared';
import type { ModuleProps } from '../types';
import { ClearDataPanel } from './ClearDataPanel';

/** The last full backup saved from this computer. The website keeps no copy. */
interface Saved {
  at: string;
  fileName: string;
  size: number;
  records: number;
  checksum: string;
}

const KEY = 'aamx-last-backup';
const readSaved = (): Saved | null => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null') as Saved | null;
  } catch {
    return null;
  }
};

const fileSize = (bytes: number) => (bytes < 1024 * 1024 ? `${formatNumber(Math.max(1, Math.round(bytes / 1024)))} KB` : `${formatNumber(Math.round(bytes / 104857.6) / 10)} MB`);
const when = (iso: string) => `${formatDate(iso)}, ${new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}`;
const STALE = 7 * 24 * 60 * 60 * 1000;

const changedAt = (row: Row) => String(row.updated_at ?? row.reviewed_at ?? row.created_at ?? row.requested_at ?? '');
const lastChange = (rows: Row[]) => rows.reduce((last, row) => (changedAt(row) > last ? changedAt(row) : last), '');

export default function BackupPage({ mod }: ModuleProps) {
  const user = useUser();
  const [records, setRecords] = useState<Records | null>(null);
  const [saved, setSaved] = useState(readSaved);
  /** What is being written now: "all" or a group's id. */
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState<string>();

  const load = useCallback(() => {
    setRecords(null);
    setError(undefined);
    readRecords()
      .then(setRecords)
      .catch((e: Error) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  const download = async (group?: (typeof DATA_GROUPS)[number]) => {
    setBusy(group?.id ?? 'all');
    setError(undefined);
    setNotice(undefined);
    try {
      const backup = await makeBackup(`${user.name} (${user.employeeId})`, group?.id ?? 'backup', group?.tables);
      saveFile(backup);
      if (!group) {
        const next = { at: new Date().toISOString(), fileName: backup.fileName, size: backup.blob.size, records: backup.records, checksum: backup.checksum };
        setSaved(next);
        try {
          localStorage.setItem(KEY, JSON.stringify(next));
        } catch {
          /* private window: remembered for this visit only */
        }
      }
      const photos = backup.missing.length ? ` ${backup.missing.length} bill photo(s) could not be read and are not in the file.` : '';
      setNotice(`${backup.fileName} is ready: ${backup.records} records, ${fileSize(backup.blob.size)}. Check your Downloads folder.${photos}`);
    } catch (e) {
      setError(`No file was made. ${(e as Error).message}`);
    } finally {
      setBusy(null);
    }
  };

  const total = records ? Object.values(records).reduce((s, rows) => s + rows.length, 0) : null;
  const due = !saved || Date.now() - new Date(saved.at).getTime() > STALE;
  const Health = due ? ShieldAlert : ShieldCheck;

  return (
    <motion.div variants={stagger(0.05)} initial="hidden" animate="show">
      <PageHeader crumbs={moduleCrumbs(user.role, mod)} title={mod.label} />

      <motion.section
        variants={fadeUp}
        aria-label="Backup status"
        className="relative mb-4 overflow-hidden rounded-[24px] p-6 text-[#FFF8EC] sm:p-7"
        style={{ background: 'radial-gradient(120% 90% at 100% 0%, rgba(244,163,0,.34), transparent 55%), linear-gradient(140deg,#1F4D2B,#0F2A19)' }}
      >
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex gap-4">
            <Health className={cn('size-11 shrink-0', due ? 'text-[#FFC56B]' : 'text-[#8EE6B8]')} />
            <div>
              <h2 className="font-display text-[26px] font-semibold leading-tight">{!saved ? 'No backup from this computer yet' : due ? 'Time for a new backup' : 'Backed up'}</h2>
              <p className="mt-1 text-[13.5px] font-medium text-[#F4ECD8]">
                {saved ? `Last full backup ${when(saved.at)} · ${saved.records} records · ${fileSize(saved.size)}` : 'Download a full backup and keep it somewhere safe.'}
              </p>
              {saved && <p className="mt-1 break-all font-mono text-[11px] text-[#EAD7A6]">SHA-256 {saved.checksum}</p>}
            </div>
          </div>
          <div className="shrink-0">
            <AamwalaButton variant="gold" icon={<Download className="size-[18px]" />} loading={busy === 'all'} disabled={!!busy} onClick={() => void download()}>
              Download full backup (JSON)
            </AamwalaButton>
            <p className="mt-2 text-[12px] font-semibold text-[#EAD7A6]">{total === null ? 'Counting records…' : `${total} records on the website now`}</p>
          </div>
        </div>
      </motion.section>

      <div aria-live="polite">
        {notice && <p className="mb-4 rounded-2xl border border-leaf/30 bg-leaf/10 px-4 py-3 text-[13.5px] font-bold text-leaf">{notice}</p>}
        {error && (
          <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-ember/40 bg-ember/10 px-4 py-3 text-[13.5px] font-bold text-ember">
            {error}
            <button type="button" onClick={load} className="focus-ring inline-flex items-center gap-1.5 rounded-full border border-ember/40 px-3 py-1.5 text-[12.5px]">
              <RotateCw className="size-3.5" /> Try again
            </button>
          </div>
        )}
      </div>

      <motion.p variants={fadeUp} className="mb-4 flex gap-2 text-[12.5px] font-semibold text-ink-soft">
        <Lock className="size-4 shrink-0 text-gold-deep" />
        The file is not locked with a password and holds bank details and phone numbers. Keep it in a private place and don’t send it on. Passwords are never in it.
      </motion.p>

      <motion.ul variants={stagger(0.04)} className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {DATA_GROUPS.map((group) => {
          const rows = records && group.tables.flatMap((t) => records[t] ?? []);
          const changed = rows ? lastChange(rows) : '';
          // the big number is products alone; their categories are named beside it
          const count = group.id === 'products' ? records?.products?.length : rows?.length;
          const extra = group.id === 'products' && records ? ` · ${records.product_categories?.length ?? 0} categories` : '';
          return (
            <motion.li key={group.id} variants={fadeUp} aria-label={group.label} className="glass flex flex-col rounded-[22px] p-5">
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-display text-[18px] font-semibold text-ink">{group.label}</h3>
                <FileJson className="size-5 shrink-0 text-gold-deep" />
              </div>
              <p className="mt-2 font-display text-[34px] font-semibold leading-none tabular text-leaf">{count === undefined ? '—' : formatNumber(count)}</p>
              <p className="mt-1 text-[12.5px] font-semibold text-ink-soft">
                {!rows ? 'Reading…' : rows.length === 0 ? 'Nothing recorded yet' : changed ? `Last change ${formatDate(changed)}` : `${rows.length} ${rows.length === 1 ? 'record' : 'records'}`}
                {extra}
              </p>
              {'sensitive' in group && <p className="mt-1 text-[11.5px] font-extrabold text-ember">Private: {group.sensitive}</p>}
              <button
                type="button"
                disabled={!!busy || !rows?.length}
                onClick={() => void download(group)}
                className="focus-ring mt-4 inline-flex items-center justify-center gap-2 rounded-full border border-gold/50 bg-white/70 px-4 py-2 text-[13px] font-extrabold text-ink transition hover:border-gold hover:bg-white disabled:opacity-45"
              >
                <Download className="size-4" /> {busy === group.id ? 'Preparing…' : 'Download JSON'}
              </button>
            </motion.li>
          );
        })}
      </motion.ul>

      <ClearDataPanel
        onCleared={(fileName) => {
          setNotice(`All data was cleared. The backup taken just before is ${fileName} in your Downloads folder.`);
          load();
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />
    </motion.div>
  );
}
