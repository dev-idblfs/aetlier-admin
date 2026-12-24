/** Edit a brand's business profile. Only changed fields are sent (each change is audited by name). */

'use client';

import { useState } from 'react';
import { toast } from 'react-hot-toast';
import { Button, Input } from '@/lib/heroui';
import ApiErrorNotice from '@/components/platform/ApiErrorNotice';
import SimpleSelect from '@/features/marketplace/components/SimpleSelect';
import { GST_STATE_OPTIONS } from '@/features/platform/constants';
import { useUpdatePlatformBrandProfileMutation } from '@/redux/services/api';

const FIELDS = ['legal_name', 'trade_name', 'billing_address', 'billing_email', 'billing_phone', 'gstin', 'state_code'];

export default function BrandProfileForm({ brand, onDone }) {
  const [updateProfile, { isLoading, error }] = useUpdatePlatformBrandProfileMutation();
  const [form, setForm] = useState(() => Object.fromEntries(FIELDS.map((key) => [key, brand[key] || ''])));

  const set = (key) => (value) => setForm((prev) => ({ ...prev, [key]: value }));

  const handleSave = async () => {
    // Send only what changed; empty strings clear optional fields.
    const changed = Object.fromEntries(
      FIELDS.filter((key) => (form[key] || '') !== (brand[key] || ''))
        .map((key) => [key, form[key].trim() === '' ? null : form[key].trim()]),
    );
    if (Object.keys(changed).length === 0) {
      onDone();
      return;
    }
    try {
      await updateProfile({ brandId: brand.id, ...changed }).unwrap();
      toast.success('Profile saved');
      onDone();
    } catch {
      // shown inline from error
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Input label="Legal name" value={form.legal_name} onValueChange={set('legal_name')} isRequired />
        <Input label="Trade name" value={form.trade_name} onValueChange={set('trade_name')} />
        <Input label="GSTIN" value={form.gstin} onValueChange={set('gstin')} description="Leave empty if not GST registered" />
        <SimpleSelect label="State" value={form.state_code} onChange={set('state_code')} options={GST_STATE_OPTIONS} placeholder="Select state" />
        <Input label="Billing address" value={form.billing_address} onValueChange={set('billing_address')} className="sm:col-span-2" />
        <Input label="Billing email" type="email" value={form.billing_email} onValueChange={set('billing_email')} />
        <Input label="Billing phone" value={form.billing_phone} onValueChange={set('billing_phone')} />
      </div>
      <ApiErrorNotice error={error} title="Profile not saved" />
      <div className="flex gap-2">
        <Button color="primary" isLoading={isLoading} isDisabled={!form.legal_name.trim()} onPress={handleSave}>Save profile</Button>
        <Button variant="secondary" onPress={onDone}>Cancel</Button>
      </div>
    </div>
  );
}
