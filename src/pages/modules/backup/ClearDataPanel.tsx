import { useState, type FormEvent } from 'react';
import { motion } from 'motion/react';
import { Trash } from 'lucide-react';
import { useUser } from '../../../auth/AuthContext';
import { authService } from '../../../auth/authService';
import { AamwalaButton } from '../../../components/ui/AamwalaButton';
import { Field, TextInput } from '../../../components/ui/form';
import { Sheet } from '../../../components/ui/Sheet';
import { makeBackup, saveFile } from '../../../data/backup';
import { CLEAR_PHRASE, clearAllData } from '../../../data/clearData';
import { describeSaveError } from '../../../data/db';
import { fadeUp } from '../../../lib/motion';

/** Empties the website. Asks for a typed phrase and the password, and saves a backup first. */
export function ClearDataPanel({ onCleared }: { onCleared: (fileName: string) => void }) {
  const user = useUser();
  const [open, setOpen] = useState(false);
  const [phrase, setPhrase] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [phraseError, setPhraseError] = useState<string>();
  const [passwordError, setPasswordError] = useState<string>();
  const [error, setError] = useState<string>();

  const close = () => {
    if (busy) return;
    setOpen(false);
    setPhrase('');
    setPassword('');
    setPhraseError(undefined);
    setPasswordError(undefined);
    setError(undefined);
  };

  const submit = async (e?: Pick<FormEvent, 'preventDefault'>) => {
    e?.preventDefault();
    if (busy) return;
    setError(undefined);
    if (phrase.trim() !== CLEAR_PHRASE) {
      setPhraseError(`Type ${CLEAR_PHRASE} in capital letters.`);
      document.getElementById('clear-phrase')?.focus();
      return;
    }
    if (!password) {
      setPasswordError('Enter your password.');
      document.getElementById('clear-password')?.focus();
      return;
    }
    setBusy(true);
    let fileName = '';
    try {
      if (!(await authService.confirmPassword(password))) {
        setPasswordError('That password is not correct.');
        return;
      }
      // no backup, no clearing
      const backup = await makeBackup(`${user.name} (${user.employeeId})`, 'before-clear');
      saveFile(backup);
      fileName = backup.fileName;
      await clearAllData(backup.missing);
      setOpen(false);
      setPhrase('');
      setPassword('');
      onCleared(fileName);
    } catch (err) {
      setError(`Nothing was deleted. ${describeSaveError(err)}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <motion.section variants={fadeUp} aria-label="Clear all data" className="mt-6 flex flex-col gap-4 rounded-[22px] border border-ember/40 bg-ember/[0.06] p-5 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h2 className="font-display text-[20px] font-semibold text-ember">Clear all data from website</h2>
        <p className="mt-1 text-[13px] font-semibold text-ink-soft">Deletes every record and starts the numbers again. Accounts and settings stay.</p>
      </div>
      <AamwalaButton variant="danger" icon={<Trash className="size-4" />} onClick={() => setOpen(true)} className="shrink-0">
        Clear all data
      </AamwalaButton>

      <Sheet
        open={open}
        onClose={close}
        keepOpen
        title="Clear all data?"
        footer={
          <>
            <AamwalaButton variant="ghost" onClick={close} disabled={busy}>
              Cancel
            </AamwalaButton>
            <AamwalaButton variant="danger" loading={busy} onClick={() => void submit()}>
              Delete everything
            </AamwalaButton>
          </>
        }
      >
        <div className="space-y-3 text-[14px] font-semibold text-ink">
          <p>These are deleted for everyone: customers, factories, products and categories, purchases and bill photos, sample issues, quotations, proforma invoices, sale invoices, receipts and vouchers.</p>
          <p>Accounts, passwords and bank details for invoices stay.</p>
          <p className="rounded-xl border border-ember/40 bg-ember/10 px-4 py-3 text-ember">
            This can’t be undone from the website. A full backup file downloads to this computer first; keep it safe.
          </p>
        </div>
        <form onSubmit={submit} noValidate className="mt-5 grid gap-5">
          <Field id="clear-phrase" label={`Type ${CLEAR_PHRASE}`} error={phraseError}>
            <TextInput
              id="clear-phrase"
              autoComplete="off"
              spellCheck={false}
              value={phrase}
              invalid={!!phraseError}
              onChange={(e) => {
                setPhrase(e.target.value);
                setPhraseError(undefined);
              }}
            />
          </Field>
          <Field id="clear-password" label="Your password" error={passwordError}>
            <TextInput
              id="clear-password"
              type="password"
              autoComplete="current-password"
              value={password}
              invalid={!!passwordError}
              onChange={(e) => {
                setPassword(e.target.value);
                setPasswordError(undefined);
              }}
            />
          </Field>
          {error && (
            <p role="alert" className="text-[13.5px] font-bold text-ember">
              {error}
            </p>
          )}
          <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
        </form>
      </Sheet>
    </motion.section>
  );
}
