/**
 * Business profile form, used by the platform console and by the brand admin during setup.
 * Presentational: only changed fields are passed to `onSave` (each change is audited by name).
 */

'use client';

import { useState } from 'react';
import { Button, Input } from '@/lib/heroui';
import { useUnsavedChangesGuard } from '@/components/layout/NavigationGuard';
import ApiErrorNotice from '@/components/platform/ApiErrorNotice';
import SimpleSelect from '@/features/marketplace/components/SimpleSelect';
import { GST_STATE_OPTIONS } from '@/features/platform/constants';
import { GSTIN_PATTERN, PAN_PATTERN } from '@/lib/validation/platform';

const FIELDS = ['legal_name', 'trade_name', 'billing_address', 'billing_email', 'billing_phone', 'gstin', 'pan', 'state_code'];
const UPPERCASE = new Set(['gstin', 'pan']);

export default function BrandProfileForm({ profile, onSave, onCancel, isSaving, error, isDisabled }) {
  const [form, setForm] = useState(() => Object.fromEntries(FIELDS.map((key) => [key, profile[key] || ''])));

  const set = (key) => (value) => setForm((prev) => ({ ...prev, [key]: UPPERCASE.has(key) ? value.toUpperCase() : value }));

  const changedKeys = FIELDS.filter((key) => form[key].trim() !== (profile[key] || ''));
  useUnsavedChangesGuard(changedKeys.length > 0);

  // Only changed values are checked, so an old bad value does not block other edits.
  const isBad = (key, pattern) => changedKeys.includes(key) && form[key].trim() !== '' && !pattern.test(form[key].trim());
  const badGstin = isBad('gstin', GSTIN_PATTERN);
  const badPan = isBad('pan', PAN_PATTERN);

  const handleSave = () => {
    // Empty strings clear optional fields.
    onSave(Object.fromEntries(changedKeys.map((key) => [key, form[key].trim() || null])));
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Input label="Legal name" value={form.legal_name} onValueChange={set('legal_name')} isRequired isDisabled={isDisabled} />
        <Input label="Trade name" value={form.trade_name} onValueChange={set('trade_name')} isDisabled={isDisabled} />
        <Input label="PAN" value={form.pan} onValueChange={set('pan')} maxLength={10} isDisabled={isDisabled}
          isInvalid={badPan} errorMessage={badPan ? 'PAN looks like ABCDE1234F' : undefined} />
        <Input label="GSTIN" value={form.gstin} onValueChange={set('gstin')} maxLength={15} isDisabled={isDisabled}
          description="Leave empty if not GST registered"
          isInvalid={badGstin} errorMessage={badGstin ? 'GSTIN format is invalid' : undefined} />
        <Input label="Business address" value={form.billing_address} onValueChange={set('billing_address')} className="sm:col-span-2" isDisabled={isDisabled} />
        <SimpleSelect label="State" value={form.state_code} onChange={set('state_code')} options={GST_STATE_OPTIONS} placeholder="Select state" isDisabled={isDisabled} />
        <Input label="Billing email" type="email" value={form.billing_email} onValueChange={set('billing_email')} isDisabled={isDisabled} />
        <Input label="Billing phone" value={form.billing_phone} onValueChange={set('billing_phone')} isDisabled={isDisabled} />
      </div>
      <ApiErrorNotice error={error} title="Profile not saved" />
      {!isDisabled && (
        <div className="flex gap-2">
          <Button color="primary" isLoading={isSaving}
            isDisabled={!form.legal_name.trim() || badPan || badGstin || (!onCancel && changedKeys.length === 0)}
            onPress={handleSave}>
            Save profile
          </Button>
          {onCancel && <Button variant="secondary" onPress={onCancel}>Cancel</Button>}
        </div>
      )}
    </div>
  );
}
