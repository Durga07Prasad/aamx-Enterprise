import { Truck, MapPin } from 'lucide-react';
import { useCollection } from '../../../data/db';
import { agentsRepo } from '../../../data/repos';
import { Field, SelectInput, TextArea, TextInput } from '../../../components/ui/form';
import { LETTERHEAD } from '../../../lib/business';
import { FormSection } from '../shared';
import type { DispatchDraft, DispatchErrors } from './dispatch';

interface Props {
  /** Prefix for element ids. */
  prefix: string;
  value: DispatchDraft;
  errors: DispatchErrors;
  onChange: <K extends keyof DispatchDraft>(key: K, value: DispatchDraft[K]) => void;
  plain?: boolean;
}

const WIDE = 'md:col-span-2 sm:col-span-2';

type TextKey = Exclude<keyof DispatchDraft, 'shipElsewhere'>;

/** Consignee (ship to) and where the goods leave from. */
export function ShippingSection({ prefix, value, errors, onChange, plain }: Props) {
  const agents = useCollection(agentsRepo);
  const places = [
    { value: LETTERHEAD.address, label: `${LETTERHEAD.name} (our address)` },
    ...agents.filter((a) => a.factoryAddress.trim()).map((a) => ({ value: `${a.factoryName}, ${a.factoryAddress}`, label: a.factoryName })),
  ];
  const id = (key: string) => `${prefix}-${key}`;

  return (
    <FormSection title="Ship to & dispatch from" icon={MapPin} plain={plain}>
      <label className={`${WIDE} flex items-center gap-3 rounded-2xl border border-gold/30 bg-white/55 px-4 py-3 text-[14px] font-bold text-ink`}>
        <input
          type="checkbox"
          className="size-[18px] accent-[#2F5D3A]"
          checked={!value.shipElsewhere}
          onChange={(e) => onChange('shipElsewhere', !e.target.checked)}
        />
        Consignee (ship to) is the same as the buyer
      </label>
      {value.shipElsewhere && (
        <>
          <Field id={id('shipName')} label="Consignee name (ship to)" error={errors.shipName}>
            <TextInput id={id('shipName')} value={value.shipName} invalid={!!errors.shipName} maxLength={120} onChange={(e) => onChange('shipName', e.target.value)} />
          </Field>
          <Field id={id('shipPhone')} label="Consignee phone" optional>
            <TextInput id={id('shipPhone')} type="tel" value={value.shipPhone} maxLength={20} onChange={(e) => onChange('shipPhone', e.target.value)} />
          </Field>
          <Field id={id('shipAddress')} label="Delivery address" error={errors.shipAddress} className={WIDE}>
            <TextArea id={id('shipAddress')} value={value.shipAddress} invalid={!!errors.shipAddress} maxLength={300} onChange={(e) => onChange('shipAddress', e.target.value)} />
          </Field>
          <Field id={id('shipGstin')} label="Consignee GSTIN" optional error={errors.shipGstin}>
            <TextInput id={id('shipGstin')} value={value.shipGstin} invalid={!!errors.shipGstin} maxLength={15} onChange={(e) => onChange('shipGstin', e.target.value.toUpperCase())} />
          </Field>
        </>
      )}
      <Field id={id('dispatchPlace')} label="Pick a dispatch place" optional>
        <SelectInput
          id={id('dispatchPlace')}
          value={places.some((p) => p.value === value.dispatchFrom) ? value.dispatchFrom : ''}
          placeholder="Typed address"
          options={places}
          onChange={(e) => onChange('dispatchFrom', e.target.value)}
        />
      </Field>
      <Field id={id('dispatchFrom')} label="Dispatch from" className={WIDE}>
        <TextArea id={id('dispatchFrom')} rows={2} value={value.dispatchFrom} maxLength={300} onChange={(e) => onChange('dispatchFrom', e.target.value)} />
      </Field>
    </FormSection>
  );
}

/** e-Way bill, delivery note, order and transport details. All optional but checked. */
export function DeliverySection({ prefix, value, errors, onChange, plain }: Props) {
  const text = (key: TextKey, label: string, more: { type?: 'date'; maxLength?: number; placeholder?: string } = {}) => (
    <Field id={`${prefix}-${key}`} label={label} optional error={errors[key]}>
      <TextInput
        id={`${prefix}-${key}`}
        type={more.type ?? 'text'}
        value={value[key]}
        invalid={!!errors[key]}
        maxLength={more.maxLength ?? 60}
        placeholder={more.placeholder}
        onChange={(e) => onChange(key, e.target.value)}
      />
    </Field>
  );

  return (
    <FormSection title="Delivery details" icon={Truck} plain={plain}>
      {text('ewayBillNo', 'e-Way bill number', { maxLength: 14, placeholder: '12 digits' })}
      {text('paymentTerms', 'Mode/terms of payment', { placeholder: 'e.g. 15 days credit' })}
      {text('deliveryNote', 'Delivery note')}
      {text('deliveryNoteDate', 'Delivery note date', { type: 'date' })}
      {text('buyerOrderNo', 'Buyer’s order number')}
      {text('buyerOrderDate', 'Buyer’s order date', { type: 'date' })}
      {text('dispatchDocNo', 'Dispatch doc number')}
      {text('dispatchedThrough', 'Dispatched through', { placeholder: 'Transporter or courier' })}
      {text('destination', 'Destination')}
      {text('billOfLading', 'Bill of lading / LR-RR number')}
      {text('vehicleNo', 'Motor vehicle number', { maxLength: 20, placeholder: 'e.g. KA 01 AB 1234' })}
      {text('otherReferences', 'Other references')}
      <Field id={`${prefix}-termsOfDelivery`} label="Terms of delivery" optional className={WIDE}>
        <TextArea id={`${prefix}-termsOfDelivery`} rows={2} value={value.termsOfDelivery} maxLength={200} onChange={(e) => onChange('termsOfDelivery', e.target.value)} />
      </Field>
    </FormSection>
  );
}
