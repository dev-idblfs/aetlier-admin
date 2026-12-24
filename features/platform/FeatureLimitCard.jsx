/** Min/max editor for one feature's numeric values. */

'use client';

import { useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'react-hot-toast';
import { Button } from '@/lib/heroui';
import { SectionCard } from '@/components/ui';
import { DEFAULT_FORM_OPTIONS, Form } from '@/components/ui/Form';
import { FormInput } from '@/components/ui/FormFields';
import ApiErrorNotice from '@/components/platform/ApiErrorNotice';
import { buildLimitSchema, limitDefaults, limitFields } from '@/lib/features';
import { useUpdatePlatformFeatureLimitMutation } from '@/redux/services/api';

function LimitForm({ item, saving, onSave }) {
  const schema = useMemo(() => buildLimitSchema(item.fields), [item.fields]);
  const methods = useForm({
    ...DEFAULT_FORM_OPTIONS,
    resolver: zodResolver(schema),
    defaultValues: limitDefaults(item.fields),
  });

  return (
    <Form methods={methods} onSubmit={onSave} className="space-y-4">
      {limitFields(item.fields).map((field) => (
        <fieldset key={field.name} className="space-y-2">
          <legend className="text-sm font-medium text-gray-900">
            {field.label}
            {field.default != null && <span className="font-normal text-gray-500"> (default {field.default})</span>}
          </legend>
          <div className="grid grid-cols-2 gap-3">
            <FormInput name={`${field.name}.min`} label="Minimum" type="number" step="any" />
            <FormInput name={`${field.name}.max`} label="Maximum" type="number" step="any" />
          </div>
        </fieldset>
      ))}
      <Button type="submit" size="sm" color="primary" className="min-h-11 sm:min-h-8" isLoading={saving} isDisabled={!methods.formState.isDirty}>
        Save limits
      </Button>
    </Form>
  );
}

export default function FeatureLimitCard({ item }) {
  const [update, { isLoading, error }] = useUpdatePlatformFeatureLimitMutation();

  const save = async (fields) => {
    try {
      await update({ key: item.key, fields }).unwrap();
      toast.success(`${item.label} limits saved`);
    } catch {
      // shown inline from error
    }
  };

  return (
    <SectionCard title={item.label}>
      <ApiErrorNotice error={error} title="Limits not saved" className="mb-3" />
      <LimitForm key={JSON.stringify(item.fields)} item={item} saving={isLoading} onSave={save} />
    </SectionCard>
  );
}
