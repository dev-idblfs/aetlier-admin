/** Create a plan: price, modules included, and per-limit caps (empty = unlimited). */

'use client';

import { useState } from 'react';
import { toast } from 'react-hot-toast';
import { Input } from '@/lib/heroui';
import { FormModal } from '@/components/ui';
import ApiErrorNotice from '@/components/platform/ApiErrorNotice';
import { LIMIT_KEYS, MODULE_KEYS } from '@/features/platform/constants';
import { humanize } from '@/features/platform/format';
import { useCreatePlatformPlanMutation } from '@/redux/services/api';

const EMPTY_LIMITS = Object.fromEntries(LIMIT_KEYS.map((key) => [key, '']));

function buildBody(form, modules, limits) {
  return {
    code: form.code.trim(),
    name: form.name.trim(),
    monthly_price: form.monthly_price.trim(),
    annual_price: form.annual_price.trim(),
    modules,
    // a missing or null limit is unlimited
    limits: Object.fromEntries(LIMIT_KEYS.map((key) => [key, limits[key].trim() === '' ? null : Number(limits[key])])),
  };
}

export default function CreatePlanModal({ isOpen, onClose }) {
  const [createPlan, { isLoading, error }] = useCreatePlatformPlanMutation();
  const [form, setForm] = useState({ code: '', name: '', monthly_price: '', annual_price: '' });
  const [modules, setModules] = useState([]);
  const [limits, setLimits] = useState(EMPTY_LIMITS);

  const setField = (key) => (value) => setForm((prev) => ({ ...prev, [key]: value }));
  const toggleModule = (key) => setModules((prev) => (prev.includes(key) ? prev.filter((m) => m !== key) : [...prev, key]));

  const handleSubmit = async () => {
    try {
      await createPlan(buildBody(form, modules, limits)).unwrap();
      toast.success('Plan created');
      setForm({ code: '', name: '', monthly_price: '', annual_price: '' });
      setModules([]);
      setLimits(EMPTY_LIMITS);
      onClose();
    } catch {
      // shown inline from error
    }
  };

  return (
    <FormModal
      isOpen={isOpen}
      onClose={onClose}
      onSubmit={handleSubmit}
      title="New plan"
      submitLabel="Create plan"
      isLoading={isLoading}
      isDisabled={!form.code.trim() || !form.name.trim() || !form.monthly_price.trim() || !form.annual_price.trim()}
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Input label="Code" value={form.code} onValueChange={setField('code')} description="Lowercase, e.g. clinic-pro" isRequired />
          <Input label="Name" value={form.name} onValueChange={setField('name')} isRequired />
          <Input label="Monthly price (₹)" type="number" value={form.monthly_price} onValueChange={setField('monthly_price')} isRequired />
          <Input label="Annual price (₹)" type="number" value={form.annual_price} onValueChange={setField('annual_price')} isRequired />
        </div>
        <fieldset>
          <legend className="text-sm font-medium text-gray-700 mb-2">Modules included</legend>
          <div className="grid grid-cols-2 gap-2">
            {MODULE_KEYS.map((key) => (
              <label key={key} className="flex items-center gap-2 text-sm text-gray-700">
                <input type="checkbox" checked={modules.includes(key)} onChange={() => toggleModule(key)} />
                {humanize(key)}
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="text-sm font-medium text-gray-700 mb-2">Limits (empty = unlimited)</legend>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {LIMIT_KEYS.map((key) => (
              <Input
                key={key}
                label={humanize(key)}
                type="number"
                value={limits[key]}
                onValueChange={(value) => setLimits((prev) => ({ ...prev, [key]: value }))}
              />
            ))}
          </div>
        </fieldset>
        <ApiErrorNotice error={error} title="Plan not created" />
      </div>
    </FormModal>
  );
}
