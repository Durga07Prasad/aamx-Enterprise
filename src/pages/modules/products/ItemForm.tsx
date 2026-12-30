import { useState, type FormEvent } from 'react';
import { RotateCcw, Save } from 'lucide-react';
import { useUser } from '../../../auth/AuthContext';
import { DuplicateIdError, describeSaveError, useCollection } from '../../../data/db';
import { categoriesRepo, productsRepo } from '../../../data/repos';
import type { Product } from '../../../data/types';
import { AamwalaButton } from '../../../components/ui/AamwalaButton';
import { CategorySelect } from '../../../components/ui/CategorySelect';
import { Field, ReadonlyValue, TextInput } from '../../../components/ui/form';
import { useToast } from '../../../components/ui/Toast';
import { focusFirstError, isRecordNumber, type Errors } from '../../../lib/validate';

interface Draft {
  name: string;
  hsn: string;
  categories: string[];
  number: string;
}
const EMPTY: Draft = { name: '', hsn: '', categories: [], number: '' };
const ORDER: Array<keyof Draft> = ['name', 'hsn', 'categories', 'number'];

interface Props {
  /** Edit this item; omit to add a new one. */
  initial?: Product;
  onSaved?: () => void;
  onCancel?: () => void;
}

export function ItemForm({ initial, onSaved, onCancel }: Props) {
  const user = useUser();
  const toast = useToast();
  const categories = useCollection(categoriesRepo);
  useCollection(productsRepo);
  const [draft, setDraft] = useState<Draft>(() =>
    initial ? { name: initial.name, hsn: initial.hsn ?? '', categories: initial.categories ?? [], number: initial.id } : EMPTY,
  );
  const [errors, setErrors] = useState<Errors<Draft>>({});
  const [saving, setSaving] = useState(false);
  const prefix = initial ? 'iedit' : 'item';
  const id = (k: string) => `${prefix}-${k}`;

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => {
    setDraft((d) => ({ ...d, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const reset = () => {
    setDraft(EMPTY);
    setErrors({});
  };

  const createCategory = async (name: string) => {
    try {
      const saved = await categoriesRepo.create({ createdBy: user.employeeId }, { id: name });
      return saved.id;
    } catch (err) {
      toast({ tone: 'error', title: 'Could not add the category', description: describeSaveError(err) });
      throw err;
    }
  };

  const validate = (): Errors<Draft> => {
    const e: Errors<Draft> = {};
    if (!draft.name.trim()) e.name = 'Enter the item name.';
    if (!/^\d{2,8}$/.test(draft.hsn.trim())) e.hsn = 'Enter the HSN code, 2 to 8 digits.';
    if (!draft.categories.length) e.categories = 'Choose at least one category.';
    if (!initial) {
      const no = draft.number.trim();
      if (!no) e.number = 'Enter the product ID.';
      else if (!isRecordNumber(no)) e.number = 'Use letters, numbers, - / or . only (up to 30 characters).';
      else if (productsRepo.hasId(no)) e.number = `Product ID ${no} already exists. Enter a different one.`;
    }
    return e;
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length) {
      focusFirstError(prefix, found, ORDER);
      return;
    }
    setSaving(true);
    try {
      const data = { name: draft.name.trim(), hsn: draft.hsn.trim(), categories: draft.categories };
      const saved = initial
        ? await productsRepo.update(initial.id, data)
        : await productsRepo.create({ ...data, createdBy: user.employeeId }, { id: draft.number.trim() });
      toast({ title: `${saved.name} ${initial ? 'updated' : 'added'}`, description: `Product ID ${saved.id}` });
      if (!initial) reset();
      onSaved?.();
    } catch (err) {
      if (err instanceof DuplicateIdError) {
        setErrors((x) => ({ ...x, number: err.message }));
        document.getElementById(id('number'))?.focus();
        return;
      }
      toast({ tone: 'error', title: 'Could not save', description: describeSaveError(err) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={onSubmit} noValidate className="grid grid-cols-1 gap-5 sm:grid-cols-2">
      <Field id={id('name')} label="Item name" error={errors.name}>
        <TextInput id={id('name')} value={draft.name} invalid={!!errors.name} maxLength={120} onChange={(e) => set('name', e.target.value)} />
      </Field>
      <Field id={id('hsn')} label="Item HSN" error={errors.hsn}>
        <TextInput id={id('hsn')} inputMode="numeric" value={draft.hsn} invalid={!!errors.hsn} maxLength={8} onChange={(e) => set('hsn', e.target.value.replace(/\D/g, ''))} className="tabular" />
      </Field>
      <Field id={id('categories')} label="Category" error={errors.categories}>
        <CategorySelect
          id={id('categories')}
          options={categories.map((c) => c.id)}
          value={draft.categories}
          onChange={(next) => set('categories', next)}
          onCreate={createCategory}
          invalid={!!errors.categories}
        />
      </Field>
      <Field id={id('number')} label="Product ID" error={errors.number}>
        {initial ? (
          <ReadonlyValue id={id('number')} value={initial.id} emphasis />
        ) : (
          <TextInput id={id('number')} value={draft.number} invalid={!!errors.number} maxLength={30} autoComplete="off" spellCheck={false} onChange={(e) => set('number', e.target.value)} className="tabular" />
        )}
      </Field>
      <div className="flex flex-wrap justify-end gap-3 sm:col-span-2">
        {onCancel ? (
          <AamwalaButton variant="ghost" onClick={onCancel}>
            Cancel
          </AamwalaButton>
        ) : (
          <AamwalaButton variant="ghost" icon={<RotateCcw className="size-4" />} onClick={reset}>
            Clear
          </AamwalaButton>
        )}
        <AamwalaButton type="submit" variant="primary" loading={saving} icon={<Save className="size-[18px]" />}>
          {initial ? 'Save changes' : 'Add item'}
        </AamwalaButton>
      </div>
    </form>
  );
}
