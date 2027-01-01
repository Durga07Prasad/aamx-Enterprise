import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, ChevronDown, Pencil, Plus, Search, X } from 'lucide-react';
import { cn } from '../../lib/cn';
import { ease } from '../../lib/motion';
import { AamwalaButton } from './AamwalaButton';

interface Props {
  id: string;
  options: string[];
  value: string[];
  onChange: (next: string[]) => void;
  /** Saves a new category and returns its name. */
  onCreate: (name: string) => Promise<string>;
  /** Renames a saved category; leave out to hide the edit buttons. */
  onRename?: (from: string, to: string) => Promise<void>;
  invalid?: boolean;
}

/** Drop-down with a search box, "Add New Category" and tick boxes. */
export function CategorySelect({ id, options, value, onChange, onCreate, onRename, invalid }: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  /** The category being renamed, and what is typed for it. */
  const [editing, setEditing] = useState<{ from: string; to: string } | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  const close = () => {
    setOpen(false);
    setQuery('');
    setAdding(false);
    setName('');
    setEditing(null);
  };

  const rename = async () => {
    if (!editing || !onRename || busy) return;
    const to = editing.to.trim();
    if (!to || to === editing.from) {
      setEditing(null);
      return;
    }
    setBusy(true);
    try {
      await onRename(editing.from, to);
      setEditing(null);
    } catch {
      // the caller has already said what went wrong
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) close();
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open]);

  const q = query.trim().toLowerCase();
  const shown = [...options].sort((a, b) => a.localeCompare(b)).filter((o) => !q || o.toLowerCase().includes(q));

  const toggle = (o: string) => onChange(value.includes(o) ? value.filter((v) => v !== o) : [...value, o]);

  const add = async () => {
    const wanted = name.trim();
    if (!wanted || busy) return;
    setBusy(true);
    try {
      const existing = options.find((o) => o.toLowerCase() === wanted.toLowerCase());
      const saved = existing ?? (await onCreate(wanted));
      if (!value.includes(saved)) onChange([...value, saved]);
      setAdding(false);
      setName('');
      setQuery('');
    } catch {
      // the caller has already said what went wrong
    } finally {
      setBusy(false);
    }
  };

  // Enter must not submit the item form, and Esc closes only this list.
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && open) {
      e.preventDefault();
      e.stopPropagation();
      close();
    }
  };
  const onEnter = (action?: () => void) => (e: KeyboardEvent) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    action?.();
  };

  return (
    <div ref={rootRef} className="relative" onKeyDown={onKeyDown}>
      <button
        id={id}
        type="button"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-describedby={invalid ? `${id}-error` : undefined}
        onClick={() => (open ? close() : setOpen(true))}
        className={cn(
          'focus-ring flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border bg-white/80 py-2 pl-4 pr-4 text-left text-[15px] font-medium text-ink transition-[border-color,box-shadow] duration-300',
          invalid
            ? 'border-flame shadow-[0_0_0_4px_rgba(228,87,46,.14)]'
            : open
              ? 'border-gold shadow-[0_0_0_4px_rgba(201,162,75,.26)]'
              : 'border-[#E6D6B4] hover:border-gold/70',
        )}
      >
        <span className={cn('min-w-0 truncate', !value.length && 'text-ink-soft/55')}>{value.length ? value.join(', ') : 'Choose category'}</span>
        <ChevronDown aria-hidden="true" className={cn('size-4 shrink-0 text-gold-deep transition-transform duration-300', open && 'rotate-180')} />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            id={`${id}-list`}
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.22, ease }}
            style={{ originY: 0 }}
            className="absolute inset-x-0 top-[calc(100%+8px)] z-30 rounded-2xl border border-gold/45 bg-[#FFFCF5] p-2 shadow-[0_24px_50px_-22px_rgba(42,26,10,.45)]"
          >
            <div className="flex items-center gap-2 rounded-full border border-[#E6D6B4] bg-white px-3.5 focus-within:border-gold">
              <Search aria-hidden="true" className="size-4 shrink-0 text-gold-deep" />
              <input
                type="text"
                value={query}
                autoFocus
                aria-label="Search category"
                placeholder="Search Category"
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={onEnter()}
                className="h-10 min-w-0 flex-1 bg-transparent text-[14px] font-medium text-ink outline-none placeholder:text-ink-soft/60"
              />
              {query && (
                <button type="button" aria-label="Clear search" onClick={() => setQuery('')} className="focus-ring rounded-full p-1 text-ink-soft hover:text-ink">
                  <X className="size-4" />
                </button>
              )}
            </div>

            {adding ? (
              <div className="mt-2 flex items-center gap-2 px-1">
                <input
                  id={`${id}-new`}
                  type="text"
                  value={name}
                  autoFocus
                  maxLength={60}
                  aria-label="Enter category name"
                  placeholder="Enter category name"
                  onChange={(e) => setName(e.target.value)}
                  onKeyDown={onEnter(add)}
                  className="h-10 min-w-0 flex-1 rounded-xl border border-[#E6D6B4] bg-white px-3 text-[14px] font-medium text-ink outline-none focus:border-gold"
                />
                <AamwalaButton size="sm" variant="primary" loading={busy} onClick={add}>
                  Add
                </AamwalaButton>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setAdding(true);
                  setName(query);
                }}
                className="focus-ring mt-2 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] font-bold text-leaf hover:bg-leaf/10"
              >
                <Plus className="size-[18px]" /> Add New Category
              </button>
            )}

            <ul className="thin-scroll mt-1 max-h-48 overflow-y-auto">
              {shown.map((o) =>
                editing?.from === o ? (
                  <li key={o} className="flex items-center gap-2 px-1 py-1">
                    <input
                      type="text"
                      value={editing.to}
                      autoFocus
                      maxLength={60}
                      aria-label={`New name for ${o}`}
                      onChange={(e) => setEditing({ from: o, to: e.target.value })}
                      onKeyDown={onEnter(() => void rename())}
                      className="h-10 min-w-0 flex-1 rounded-xl border border-[#E6D6B4] bg-white px-3 text-[14px] font-medium text-ink outline-none focus:border-gold"
                    />
                    <AamwalaButton size="icon" variant="primary" loading={busy} aria-label="Save the name" onClick={() => void rename()}>
                      <Check className="size-4" />
                    </AamwalaButton>
                    <AamwalaButton size="icon" variant="ghost" aria-label="Keep the old name" onClick={() => setEditing(null)}>
                      <X className="size-4" />
                    </AamwalaButton>
                  </li>
                ) : (
                  <li key={o} className="flex items-center rounded-xl hover:bg-saffron/10">
                    <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 px-3 py-2.5 text-[14px] font-semibold text-ink">
                      <input type="checkbox" checked={value.includes(o)} onChange={() => toggle(o)} onKeyDown={onEnter(() => toggle(o))} className="size-[18px] accent-[#1F4D2B]" />
                      {o}
                    </label>
                    {onRename && (
                      <button
                        type="button"
                        aria-label={`Edit category ${o}`}
                        title="Edit name"
                        onClick={() => setEditing({ from: o, to: o })}
                        className="focus-ring mr-1 rounded-full p-2 text-ink-soft hover:bg-white hover:text-ink"
                      >
                        <Pencil className="size-4" />
                      </button>
                    )}
                  </li>
                ),
              )}
              {!shown.length && <li className="px-3 py-3 text-[13px] font-semibold text-ink-soft">No matching category</li>}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
