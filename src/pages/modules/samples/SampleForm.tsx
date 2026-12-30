import { useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { Plus, RotateCcw, Save, Trash } from 'lucide-react';
import { useUser } from '../../../auth/AuthContext';
import { authService } from '../../../auth/authService';
import { describeSaveError, useCollection } from '../../../data/db';
import { customersRepo, invoicesRepo, productsRepo, purchasesRepo, samplesRepo } from '../../../data/repos';
import type { SampleIssue } from '../../../data/types';
import { AamwalaButton } from '../../../components/ui/AamwalaButton';
import { Field, FieldError, ReadonlyValue, SelectInput, TextInput } from '../../../components/ui/form';
import { useToast } from '../../../components/ui/Toast';
import { formatDate, formatNumber, parseAmount, todayISODate } from '../../../lib/format';
import { modulePath } from '../../../lib/modules';
import { lotRows } from '../../../lib/stock';

interface Row {
  key: string;
  stockId: string;
  /** "productId|unit" of one product in that stock. */
  product: string;
  qty: string;
}

const blankRow = (): Row => ({ key: crypto.randomUUID(), stockId: '', product: '', qty: '' });
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

interface Props {
  /** Change this issue; omit to make a new one. */
  initial?: SampleIssue;
  onSaved?: () => void;
  onCancel?: () => void;
}

/** Samples given to one customer, any number of products, each from a stock ID. */
export function SampleForm({ initial, onSaved, onCancel }: Props) {
  const user = useUser();
  const toast = useToast();
  const customers = useCollection(customersRepo);
  const products = useCollection(productsRepo);
  const purchases = useCollection(purchasesRepo);
  const invoices = useCollection(invoicesRepo);
  const samples = useCollection(samplesRepo);
  const staff = useMemo(() => authService.listStaff(), []);

  const [date, setDate] = useState(initial?.date ?? todayISODate());
  const [customerName, setCustomerName] = useState(initial?.customerName ?? '');
  const [issuedBy, setIssuedBy] = useState(initial?.issuedBy ?? user.name);
  const [rows, setRows] = useState<Row[]>(() =>
    initial ? initial.items.map((i) => ({ key: i.key, stockId: i.stockId, product: `${i.productId}|${i.unit}`, qty: String(i.qty) })) : [blankRow()],
  );
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [saving, setSaving] = useState(false);
  const prefix = initial ? 'sedit' : 'sample';
  const id = (k: string) => `${prefix}-${k}`;

  // the issue being changed is left out, so its own quantities are free again
  const lots = useMemo(
    () => lotRows(products, purchases, invoices, samples.filter((s) => s.id !== initial?.id)),
    [products, purchases, invoices, samples, initial],
  );
  const stockOptions = useMemo(
    () =>
      [...purchases]
        .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
        .map((p) => ({ value: p.id, label: `${p.id} · ${p.factoryName} · ${formatDate(p.date)}` })),
    [purchases],
  );
  const lotOf = (r: Row) => lots.find((l) => l.key === `${r.stockId}|${r.product}`);

  const matches = customers.filter((c) => [c.id, c.companyName, c.name].some((v) => same(v, customerName)));
  const customer = matches.length === 1 ? matches[0] : undefined;

  const clear = (key: string) => {
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };
  const setRow = (key: string, patch: Partial<Row>) => setRows((all) => all.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  const reset = () => {
    setDate(todayISODate());
    setCustomerName('');
    setIssuedBy(user.name);
    setRows([blankRow()]);
    setErrors({});
  };

  const validate = () => {
    const e: Record<string, string> = {};
    if (!date) e.date = 'Choose the date of issue.';
    else if (date > todayISODate()) e.date = 'The date can’t be in the future.';
    if (!customerName.trim()) e.customer = 'Enter the customer’s name.';
    if (!issuedBy.trim()) e.issuedBy = 'Enter who issued the sample.';
    // several rows may draw on the same stock
    const taken = new Map<string, number>();
    for (const r of rows) {
      const lot = lotOf(r);
      const n = parseAmount(r.qty);
      if (!r.stockId) e[`${r.key}-stock`] = 'Choose the stock ID.';
      else if (!lot) e[`${r.key}-product`] = 'Choose the product.';
      if (!Number.isFinite(n) || n <= 0) e[`${r.key}-qty`] = 'Enter a quantity above zero.';
      else if (lot) {
        const total = (taken.get(lot.key) ?? 0) + n;
        taken.set(lot.key, total);
        const most = lot.purchased - lot.sampled;
        if (total > most) e[`${r.key}-qty`] = `Only ${formatNumber(most)} ${lot.unit} of this stock is left to sample.`;
      }
    }
    return e;
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length) {
      const first = ['date', 'customer', 'issuedBy', ...rows.flatMap((r) => [`${r.key}-stock`, `${r.key}-product`, `${r.key}-qty`])].find((k) => found[k]);
      if (first) document.getElementById(id(first))?.focus();
      return;
    }
    setSaving(true);
    try {
      const data = {
        date,
        customerId: customer?.id,
        customerName: customer?.companyName ?? customerName.trim(),
        issuedBy: issuedBy.trim(),
        items: rows.map((r) => {
          const lot = lotOf(r)!;
          return { key: r.key, stockId: r.stockId, productId: lot.productId, productName: lot.name, qty: parseAmount(r.qty), unit: lot.unit };
        }),
      };
      const saved = initial ? await samplesRepo.update(initial.id, data) : await samplesRepo.create({ ...data, createdBy: user.employeeId });
      toast({ title: `Sample issue ${saved.id} ${initial ? 'updated' : 'saved'}`, description: `${saved.customerName} · removed from stock` });
      if (!initial) reset();
      onSaved?.();
    } catch (err) {
      toast({ tone: 'error', title: 'Could not save', description: describeSaveError(err) });
    } finally {
      setSaving(false);
    }
  };

  if (!purchases.length) {
    return (
      <p className="rounded-2xl border border-dashed border-gold/60 bg-cream/70 p-4 text-[14px] font-semibold text-ink-soft">
        Samples are issued from a stock ID, and there is no stock yet.{' '}
        <Link to={modulePath('new-purchase')} className="font-bold text-gold-deep underline underline-offset-4">
          Add a purchase first
        </Link>
        .
      </p>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <Field id={id('number')} label="Issue number">
          <ReadonlyValue id={id('number')} value={initial?.id ?? samplesRepo.peekNextId()} emphasis />
        </Field>
        <Field id={id('date')} label="Date of issue" error={errors.date}>
          <TextInput
            id={id('date')}
            type="date"
            value={date}
            max={todayISODate()}
            invalid={!!errors.date}
            onChange={(e) => {
              setDate(e.target.value);
              clear('date');
            }}
          />
        </Field>
        <Field id={id('customer')} label="Customer name" error={errors.customer}>
          <TextInput
            id={id('customer')}
            value={customerName}
            invalid={!!errors.customer}
            maxLength={120}
            list={id('customers')}
            autoComplete="off"
            onChange={(e) => {
              setCustomerName(e.target.value);
              clear('customer');
            }}
          />
          <datalist id={id('customers')}>
            {customers.map((c) => (
              <option key={c.id} value={c.companyName}>
                {c.id}
              </option>
            ))}
          </datalist>
        </Field>
        <Field id={id('issuedBy')} label="Issued member" error={errors.issuedBy}>
          <TextInput
            id={id('issuedBy')}
            value={issuedBy}
            invalid={!!errors.issuedBy}
            maxLength={80}
            list={id('staff')}
            autoComplete="off"
            onChange={(e) => {
              setIssuedBy(e.target.value);
              clear('issuedBy');
            }}
          />
          <datalist id={id('staff')}>
            {staff.map((s) => (
              <option key={s.employeeId} value={s.name} />
            ))}
          </datalist>
        </Field>
      </div>

      <h3 className="mb-3 mt-7 flex items-center gap-2 text-[12px] font-extrabold uppercase tracking-[0.18em] text-gold-deep">
        <span aria-hidden="true" className="h-px w-5 bg-gold" />
        Products
      </h3>
      <ul className="space-y-3">
        {rows.map((r, n) => {
          const lot = lotOf(r);
          const inLot = lots.filter((l) => l.stockId === r.stockId);
          const more = lot && parseAmount(r.qty) > lot.remaining;
          return (
            <li key={r.key} className="grid grid-cols-1 items-start gap-4 rounded-2xl border border-gold/30 bg-white/50 p-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_150px_auto]">
              <Field id={id(`${r.key}-stock`)} label="Stock ID" error={errors[`${r.key}-stock`]}>
                <SelectInput
                  id={id(`${r.key}-stock`)}
                  value={r.stockId}
                  invalid={!!errors[`${r.key}-stock`]}
                  placeholder="Choose a stock ID"
                  options={stockOptions}
                  onChange={(e) => {
                    const own = lots.filter((l) => l.stockId === e.target.value);
                    // a stock with one product needs no second choice
                    setRow(r.key, { stockId: e.target.value, product: own.length === 1 ? `${own[0]!.productId}|${own[0]!.unit}` : '' });
                    clear(`${r.key}-stock`);
                  }}
                />
              </Field>
              <Field
                id={id(`${r.key}-product`)}
                label="Product name"
                error={errors[`${r.key}-product`]}
                hint={lot ? `In stock: ${formatNumber(lot.remaining)} ${lot.unit}` : undefined}
              >
                <SelectInput
                  id={id(`${r.key}-product`)}
                  value={r.product}
                  invalid={!!errors[`${r.key}-product`]}
                  disabled={!r.stockId}
                  placeholder={r.stockId ? 'Choose a product' : 'Choose the stock ID first'}
                  options={inLot.map((l) => ({ value: `${l.productId}|${l.unit}`, label: `${l.name} (${l.unit})` }))}
                  onChange={(e) => {
                    setRow(r.key, { product: e.target.value });
                    clear(`${r.key}-product`);
                  }}
                />
              </Field>
              <Field
                id={id(`${r.key}-qty`)}
                label="Quantity"
                error={errors[`${r.key}-qty`]}
                hint={more ? 'More than is in stock' : undefined}
              >
                <TextInput
                  id={id(`${r.key}-qty`)}
                  inputMode="decimal"
                  value={r.qty}
                  invalid={!!errors[`${r.key}-qty`]}
                  suffix={lot?.unit}
                  onChange={(e) => {
                    setRow(r.key, { qty: e.target.value });
                    clear(`${r.key}-qty`);
                  }}
                  placeholder="0"
                  className="tabular"
                />
              </Field>
              <div className="flex justify-end md:pt-7">
                <AamwalaButton
                  size="icon"
                  variant="danger"
                  aria-label={`Remove product ${n + 1}`}
                  disabled={rows.length === 1}
                  onClick={() => setRows((all) => all.filter((x) => x.key !== r.key))}
                >
                  <Trash className="size-4" />
                </AamwalaButton>
              </div>
            </li>
          );
        })}
      </ul>
      <FieldError id={id('items-error')} message={errors.items} />
      <div className="mt-4">
        <AamwalaButton id={id('add-product')} variant="gold" icon={<Plus className="size-[18px]" />} onClick={() => setRows((all) => [...all, blankRow()])}>
          Add another product
        </AamwalaButton>
      </div>

      <div className="mt-6 flex flex-wrap justify-end gap-3 border-t border-gold/25 pt-5">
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
          {initial ? 'Save changes' : 'Save sample issue'}
        </AamwalaButton>
      </div>
    </form>
  );
}
