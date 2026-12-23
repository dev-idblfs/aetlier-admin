/**
 * Platform console: Aetlier's supplier details used on SaaS invoices (GSTIN, state, SAC, numbering).
 */

'use client';

import { useState } from 'react';
import { toast } from 'react-hot-toast';
import { Button, Input, Spinner } from '@/lib/heroui';
import { ListPageLayout, SectionCard } from '@/components/ui';
import ApiErrorNotice from '@/components/platform/ApiErrorNotice';
import SimpleSelect from '@/features/marketplace/components/SimpleSelect';
import { GST_STATE_OPTIONS } from '@/features/platform/constants';
import { useGetPlatformSettingsQuery, usePutPlatformSettingsMutation } from '@/redux/services/api';

/** The backend replaces the whole record, so every field is sent. Empty optionals become null. */
function toPayload(form) {
  return {
    ...form,
    trade_name: form.trade_name || null,
    pan: form.pan || null,
    email: form.email || null,
    phone: form.phone || null,
    payment_terms_days: Number(form.payment_terms_days),
    tds_rate_194j: String(form.tds_rate_194j),
  };
}

function fromSettings(data) {
  return {
    legal_name: data.legal_name || '',
    trade_name: data.trade_name || '',
    gstin: data.gstin || '',
    pan: data.pan || '',
    state_code: data.state_code || '',
    address: data.address || '',
    email: data.email || '',
    phone: data.phone || '',
    sac_code: data.sac_code || '998315',
    invoice_prefix: data.invoice_prefix || 'AET',
    payment_terms_days: String(data.payment_terms_days ?? 15),
    tds_rate_194j: String(data.tds_rate_194j ?? 10),
  };
}

/** Mounted with the loaded record as `key`, so the form always starts from the saved values. */
function SettingsForm({ initial }) {
  const [saveSettings, saveState] = usePutPlatformSettingsMutation();
  const [form, setForm] = useState(() => fromSettings(initial));

  const set = (key) => (value) => setForm((prev) => ({ ...prev, [key]: value }));

  const handleSave = async () => {
    try {
      await saveSettings(toPayload(form)).unwrap();
      toast.success('Supplier settings saved');
    } catch {
      // shown inline from saveState.error
    }
  };

  return (
    <>
      <ApiErrorNotice error={saveState.error} title="Supplier settings not saved" />
      <div className="max-w-3xl space-y-4">
        <SectionCard title="Supplier" description="Aetlier's legal entity as printed on SaaS invoices. GSTIN must start with the state code.">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input label="Legal name" value={form.legal_name} onValueChange={set('legal_name')} isRequired />
            <Input label="Trade name" value={form.trade_name} onValueChange={set('trade_name')} />
            <Input label="GSTIN" value={form.gstin} onValueChange={set('gstin')} isRequired />
            <Input label="PAN" value={form.pan} onValueChange={set('pan')} />
            <SimpleSelect label="State" value={form.state_code} onChange={set('state_code')} options={GST_STATE_OPTIONS} placeholder="Select state" isRequired />
            <Input label="Address" value={form.address} onValueChange={set('address')} isRequired />
            <Input label="Email" type="email" value={form.email} onValueChange={set('email')} />
            <Input label="Phone" value={form.phone} onValueChange={set('phone')} />
          </div>
        </SectionCard>
        <SectionCard title="Invoicing" description="Numbering runs per financial year. Changing the SAC code affects new invoices only.">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input label="SAC code" value={form.sac_code} onValueChange={set('sac_code')} isRequired />
            <Input label="Invoice prefix (2-3 capitals)" value={form.invoice_prefix} onValueChange={set('invoice_prefix')} isRequired />
            <Input label="Payment terms (days)" type="number" value={form.payment_terms_days} onValueChange={set('payment_terms_days')} />
            <Input label="TDS rate under 194J (%)" type="number" value={form.tds_rate_194j} onValueChange={set('tds_rate_194j')} />
          </div>
        </SectionCard>
        <div>
          <Button color="primary" isLoading={saveState.isLoading} onPress={handleSave}>Save supplier settings</Button>
        </div>
      </div>
    </>
  );
}

export default function PlatformSettingsPage() {
  const { data, error, isLoading } = useGetPlatformSettingsQuery();

  return (
    <ListPageLayout
      title="Platform settings"
      breadcrumbs={[{ label: 'Brands', href: '/platform/brands' }, { label: 'Platform settings' }]}
    >
      <ApiErrorNotice error={error} title="Supplier settings unavailable" />
      {isLoading && <div className="flex justify-center py-12"><Spinner /></div>}
      {data && <SettingsForm key={data.updated_at} initial={data} />}
    </ListPageLayout>
  );
}
